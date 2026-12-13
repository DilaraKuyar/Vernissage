// User artworks (PhotoStudio results). Only JPEG up to 1 MB, max 20 per user.
// When one is deleted, it is also removed from exhibitions together with its reactions, and a published
// exhibition left with fewer than MIN_ITEMS_TO_PUBLISH artworks goes back to draft (the publish rule).
import { Exhibition, MIN_ITEMS_TO_PUBLISH } from '../models/Exhibition.js';
import { Reaction } from '../models/Reaction.js';
import { MAX_USER_ARTWORKS, UserArtwork } from '../models/UserArtwork.js';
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
export async function uploadUserArtwork(req, res) {
  if (!req.file) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'An image file is required (field name: image)');
  }
  if (req.file.mimetype !== 'image/jpeg' || !isJpeg(req.file.buffer)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Only JPEG images are allowed');
  }

  const count = await UserArtwork.countDocuments({ owner: req.user._id });
  if (count >= MAX_USER_ARTWORKS) {
    throw new ApiError(
      400,
      'LIMIT_REACHED',
      `You can have at most ${MAX_USER_ARTWORKS} artworks. Delete one to add a new one.`
    );
  }

  const { title, styleMetObjectId, width, height } = req.body;
  const size = jpegSize(req.file.buffer);

  const artwork = await UserArtwork.create({
    owner: req.user._id,
    title,
    image: req.file.buffer,
    contentType: 'image/jpeg',
    width: size?.width ?? width ?? null,
    height: size?.height ?? height ?? null,
    styleMetObjectId,
  });

  // Plan section 6: 201 { id, title, imageUrl }
  res.status(201).json({
    id: artwork._id,
    title: artwork.title,
    imageUrl: `/api/user-artworks/${artwork._id}/image`,
    width: artwork.width,
    height: artwork.height,
    styleMetObjectId: artwork.styleMetObjectId,
  });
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
  const itemKey = `user:${artwork._id}`;
  const usedIn = await Exhibition.find({ 'items.userArtworkId': artwork._id }).distinct('_id');

  // Remove it from every exhibition that uses it and delete its reactions
  await Exhibition.updateMany(
    { _id: { $in: usedIn } },
    { $pull: { items: { userArtworkId: artwork._id } } }
  );
  await Reaction.deleteMany({ itemKey });

  // A published exhibition may not have fewer artworks than the publish rule asks for
  await Exhibition.updateMany(
    {
      _id: { $in: usedIn },
      status: 'published',
      $expr: { $lt: [{ $size: '$items' }, MIN_ITEMS_TO_PUBLISH] },
    },
    { $set: { status: 'draft' } }
  );

  await artwork.deleteOne();
  res.status(204).end();
}
