// User artworks (PhotoStudio results). Only JPEG up to 1 MB, max 20 per user.
// Each new one also keeps the photo it was made from ("original", 1024 px, owner only) and the studio
// settings, so its owner can edit it later; the id stays the same, so every wall shows the new version.
// When one is deleted, it is also removed from exhibitions together with its reactions, and a published
// exhibition left with fewer than MIN_ITEMS_TO_PUBLISH artworks goes back to draft (the publish rule).
import { Exhibition, MIN_ITEMS_TO_PUBLISH } from '../models/Exhibition.js';
import {
  MAX_ORIGINAL_SIDE,
  MAX_USER_ARTWORKS,
  UserArtwork,
  userArtworkImageUrl,
} from '../models/UserArtwork.js';
import { removeUserArtworksFromExhibitions } from '../services/cleanup.js';
import { ApiError } from '../utils/ApiError.js';

// Checks the first bytes to see if the file is really a JPEG (FF D8 FF)
function isJpeg(buffer) {
  return buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
}

// Reads width and height from the JPEG header (SOF marker). Returns null if not found.
function jpegSize(buffer) {
  let i = 2;
  while (i + 9 < buffer.length) {
    if (buffer[i] !== 0xff) return null;
    const marker = buffer[i + 1];
    const length = buffer.readUInt16BE(i + 2);
    const isSof = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isSof) {
      return { height: buffer.readUInt16BE(i + 5), width: buffer.readUInt16BE(i + 7) };
    }
    i += 2 + length;
  }
  return null;
}

async function loadArtwork(id) {
  const artwork = await UserArtwork.findById(id);
  if (!artwork) throw new ApiError(404, 'NOT_FOUND', 'Artwork not found');
  return artwork;
}

// Only the owner: editing and the original photo are private, admins included
async function loadOwnedArtwork(req, select) {
  const query = UserArtwork.findById(req.params.id);
  const artwork = await (select ? query.select(select) : query);
  if (!artwork) throw new ApiError(404, 'NOT_FOUND', 'Artwork not found');
  if (artwork.owner.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'FORBIDDEN', 'You can only edit your own artworks');
  }
  return artwork;
}

// The uploaded files: multer puts them in req.files.image[0] and req.files.original[0]
function uploadedFile(req, field) {
  return req.files?.[field]?.[0] ?? null;
}

function assertJpeg(file, what) {
  if (file.mimetype !== 'image/jpeg' || !isJpeg(file.buffer)) {
    throw new ApiError(400, 'VALIDATION_ERROR', `${what} must be a JPEG image`);
  }
}

// The original must be the studio's 1024 px copy, not the full-size photo
function assertOriginal(file) {
  assertJpeg(file, 'The original photo');
  const size = jpegSize(file.buffer);
  if (size && Math.max(size.width, size.height) > MAX_ORIGINAL_SIDE) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      `The original photo must be at most ${MAX_ORIGINAL_SIDE} px on its long side`
    );
  }
}

// The slider values sent in the request (only the ones that were sent), or null
function settingsFrom(body) {
  const sent = Object.entries({
    brushSize: body.brushSize,
    colorStrength: body.colorStrength,
    grain: body.grain,
  }).filter(([, value]) => value !== undefined);
  return sent.length > 0 ? Object.fromEntries(sent) : null;
}

// What the owner gets back after saving (no image data)
function artworkAnswer(artwork) {
  return {
    id: artwork._id,
    title: artwork.title,
    imageUrl: userArtworkImageUrl(artwork),
    width: artwork.width,
    height: artwork.height,
    styleMetObjectId: artwork.styleMetObjectId,
    hasOriginal: artwork.hasOriginal,
    settings: artwork.settings ?? null,
    updatedAt: artwork.updatedAt,
  };
}

// Loads an artwork the logged-in user may manage (its owner or an admin)
async function loadOwnArtwork(req) {
  const artwork = await loadArtwork(req.params.id);
  const isOwner = artwork.owner.toString() === req.user._id.toString();
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'FORBIDDEN', 'You can only manage your own artworks');
  }
  return artwork;
}

// The exhibitions that use an artwork, and which of them deleting it would send back to draft
async function usageOf(artworkId) {
  const exhibitions = await Exhibition.find({ 'items.userArtworkId': artworkId })
    .select('title status items')
    .sort({ title: 1 });
  return exhibitions.map((exhibition) => {
    const artworksLeft = exhibition.items.filter(
      (item) => item.userArtworkId?.toString() !== artworkId.toString()
    ).length;
    return {
      id: exhibition._id,
      title: exhibition.title,
      status: exhibition.status,
      artworksLeft,
      becomesDraft: exhibition.status === 'published' && artworksLeft < MIN_ITEMS_TO_PUBLISH,
    };
  });
}

// POST /api/user-artworks  (multipart/form-data, file field name: "image")
// Optional second file "original" (the 1024 px photo) and fields brushSize, colorStrength, grain.
export async function uploadUserArtwork(req, res) {
  const image = uploadedFile(req, 'image');
  const original = uploadedFile(req, 'original');
  if (!image) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'An image file is required (field name: image)');
  }
  if (image.mimetype !== 'image/jpeg' || !isJpeg(image.buffer)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Only JPEG images are allowed');
  }
  if (original) assertOriginal(original);

  const count = await UserArtwork.countDocuments({ owner: req.user._id });
  if (count >= MAX_USER_ARTWORKS) {
    throw new ApiError(
      400,
      'LIMIT_REACHED',
      `You can have at most ${MAX_USER_ARTWORKS} artworks. Delete one to add a new one.`
    );
  }

  const { title, styleMetObjectId, width, height } = req.body;
  const size = jpegSize(image.buffer);

  const artwork = await UserArtwork.create({
    owner: req.user._id,
    title,
    image: image.buffer,
    contentType: 'image/jpeg',
    width: size?.width ?? width ?? null,
    height: size?.height ?? height ?? null,
    styleMetObjectId,
    ...(original ? { original: original.buffer, hasOriginal: true } : {}),
    settings: settingsFrom(req.body),
  });

  // Plan section 6: 201 { id, title, imageUrl }
  res.status(201).json(artworkAnswer(artwork));
}

// PATCH /api/user-artworks/:id  (owner only; multipart/form-data or JSON)
// Fields title, styleMetObjectId, brushSize, colorStrength, grain; files image and original.
// A new image needs a saved original (or one in the same request): older artworks without one can only
// change their title.
export async function updateUserArtwork(req, res) {
  const artwork = await loadOwnedArtwork(req);
  const image = uploadedFile(req, 'image');
  const original = uploadedFile(req, 'original');
  const { title, styleMetObjectId } = req.body;
  const settings = settingsFrom(req.body);

  if (!image && !original && title === undefined && styleMetObjectId === undefined && !settings) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Nothing to update');
  }
  if (original) assertOriginal(original);
  if (image) assertJpeg(image, 'The image');
  if ((image || settings || styleMetObjectId !== undefined) && !artwork.hasOriginal && !original) {
    throw new ApiError(
      400,
      'NO_ORIGINAL',
      'This photo was saved before editing was available, so only its title can change'
    );
  }
  if (original && !image) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'A new original photo needs its new painting too');
  }

  if (title !== undefined) artwork.title = title;
  if (styleMetObjectId !== undefined) artwork.styleMetObjectId = styleMetObjectId;
  if (settings) artwork.settings = { ...artwork.settings?.toObject?.(), ...settings };
  if (original) {
    artwork.original = original.buffer;
    artwork.hasOriginal = true;
  }
  if (image) {
    const size = jpegSize(image.buffer);
    artwork.image = image.buffer;
    artwork.width = size?.width ?? artwork.width;
    artwork.height = size?.height ?? artwork.height;
  }
  await artwork.save(); // updatedAt changes, so imageUrl gets a new ?v=

  res.json(artworkAnswer(artwork));
}

// GET /api/user-artworks/:id/original  (owner only, never cached)
export async function getArtworkOriginal(req, res) {
  const artwork = await loadOwnedArtwork(req, '+original');
  if (!artwork.hasOriginal || !artwork.original) {
    throw new ApiError(404, 'NOT_FOUND', 'This artwork has no saved original photo');
  }
  res.set('Content-Type', 'image/jpeg');
  res.set('Cache-Control', 'private, no-store');
  res.send(artwork.original);
}

// GET /api/user-artworks/mine
export async function listMyArtworks(req, res) {
  const artworks = await UserArtwork.find({ owner: req.user._id }).sort({ createdAt: -1 });
  res.json({ items: artworks, max: MAX_USER_ARTWORKS });
}

// GET /api/user-artworks/:id/image
export async function getArtworkImage(req, res) {
  const artwork = await UserArtwork.findById(req.params.id).select('+image contentType');
  if (!artwork) throw new ApiError(404, 'NOT_FOUND', 'Artwork not found');

  res.set('Content-Type', artwork.contentType || 'image/jpeg');
  res.set('Cache-Control', 'public, max-age=86400');
  res.send(artwork.image);
}

// GET /api/user-artworks/:id/usage -> { exhibitions: [{ id, title, status, artworksLeft, becomesDraft }] }
// What deleting the artwork would change, so the client can say it before asking to confirm.
export async function getArtworkUsage(req, res) {
  const artwork = await loadOwnArtwork(req);
  res.json({ exhibitions: await usageOf(artwork._id), minItemsToPublish: MIN_ITEMS_TO_PUBLISH });
}

// DELETE /api/user-artworks/:id
export async function deleteUserArtwork(req, res) {
  const artwork = await loadOwnArtwork(req);
  await removeUserArtworksFromExhibitions([artwork._id]);
  await artwork.deleteOne();
  res.status(204).end();
}
