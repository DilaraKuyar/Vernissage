// Personal artwork collections (/api/collections): create, edit metadata & visibility, upload cover,
// save artworks in 1 click, edit notes, remove artworks, and move artworks between collections.
import { Follow } from '../models/Follow.js';
import { User, normalizeSettings } from '../models/User.js';
import {
  MAX_COLLECTIONS_PER_USER,
  MAX_ITEMS_PER_COLLECTION,
  UserCollection,
  collectionCoverUrl,
} from '../models/UserCollection.js';
import { createNotification } from '../services/notifications.js';
import { ApiError } from '../utils/ApiError.js';

function detectImageMime(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png';
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function serializeItem(item) {
  return {
    metObjectId: item.metObjectId,
    title: item.title || 'Untitled',
    artist: item.artist || '',
    date: item.date || '',
    department: item.department || '',
    note: item.note || '',
    addedAt: item.addedAt,
    imageUrl: `/api/collection/image/${item.metObjectId}?size=small`,
  };
}

export function serializeCollection(col, viewerId = null) {
  const owner =
    col.owner && typeof col.owner === 'object' && col.owner.username
      ? { _id: col.owner._id, username: col.owner.username }
      : col.owner;
  const likedIds = Array.isArray(col.likedBy) ? col.likedBy : [];
  const likedByMe = viewerId
    ? likedIds.some((id) => id.toString() === viewerId.toString())
    : false;
  return {
    _id: col._id,
    name: col.name,
    description: col.description || '',
    visibility: col.visibility,
    coverMetObjectId: col.coverMetObjectId ?? null,
    hasCustomCover: Boolean(col.coverImage?.updatedAt),
    coverUrl: collectionCoverUrl(col),
    itemsCount: col.items.length,
    likesCount: likedIds.length,
    likedByMe,
    items: col.items.map(serializeItem),
    owner,
    createdAt: col.createdAt,
    updatedAt: col.updatedAt,
  };
}

async function loadOwnedCollection(id, userId) {
  const col = await UserCollection.findById(id);
  if (!col) throw new ApiError(404, 'NOT_FOUND', 'Collection not found.');
  if (col.owner.toString() !== userId.toString()) {
    throw new ApiError(403, 'FORBIDDEN', 'You can only manage your own collections.');
  }
  return col;
}

// GET /api/collections/:id/cover
export async function getCollectionCover(req, res) {
  const col = await UserCollection.findById(req.params.id).select(
    '+coverImage.data +coverImage.contentType coverImage.updatedAt'
  );
  if (!col?.coverImage?.data) throw new ApiError(404, 'NOT_FOUND', 'Cover image not found.');
  res.setHeader('Content-Type', col.coverImage.contentType || 'image/jpeg');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(col.coverImage.data);
}

// GET /api/collections/curator/:username (public collections of a curator)
export async function listPublicByCurator(req, res) {
  const user = await User.findOne({ username: req.params.username }).select(
    '_id username isActive settings'
  );
  if (!user || user.isActive === false) throw new ApiError(404, 'NOT_FOUND', 'Curator not found.');
  const selfOrAdmin =
    req.user &&
    (req.user.role === 'admin' || req.user._id.toString() === user._id.toString());
  const settings = normalizeSettings(user.settings);
  if (!selfOrAdmin && settings.profileVisibility === 'private') {
    throw new ApiError(404, 'NOT_FOUND', 'Curator not found.');
  }
  if (!selfOrAdmin && settings.profileVisibility === 'followers') {
    const follows = req.user
      ? await Follow.exists({ follower: req.user._id, following: user._id })
      : null;
    if (!follows) return res.json({ items: [] });
  }
  const collections = await UserCollection.find({ owner: user._id, visibility: 'public' })
    .sort({ updatedAt: -1 })
    .populate('owner', 'username');
  res.json({ items: collections.map((c) => serializeCollection(c, req.user?._id)) });
}

// GET /api/collections/mine
export async function listMyCollections(req, res) {
  const collections = await UserCollection.find({ owner: req.user._id }).sort({ updatedAt: -1 });
  res.json({ items: collections.map((c) => serializeCollection(c, req.user._id)) });
}

// GET /api/collections/:id
export async function getCollection(req, res) {
  const col = await UserCollection.findById(req.params.id).populate('owner', 'username isActive');
  if (!col) throw new ApiError(404, 'NOT_FOUND', 'Collection not found.');
  const isOwner = req.user && col.owner?._id?.toString() === req.user._id.toString();
  const isAdmin = req.user?.role === 'admin';
  if (col.owner?.isActive === false && !isOwner && !isAdmin) {
    throw new ApiError(404, 'NOT_FOUND', 'Collection not found.');
  }
  if (col.visibility === 'private' && !isOwner && !isAdmin) {
    throw new ApiError(404, 'NOT_FOUND', 'Collection not found.');
  }
  res.json(serializeCollection(col, req.user?._id));
}

// POST /api/collections/:id/like -> { liked, likesCount }
export async function toggleCollectionLike(req, res) {
  const col = await UserCollection.findById(req.params.id);
  if (!col) throw new ApiError(404, 'NOT_FOUND', 'Collection not found.');
  const isOwner = col.owner.toString() === req.user._id.toString();
  if (col.visibility === 'private' && !isOwner && req.user.role !== 'admin') {
    throw new ApiError(404, 'NOT_FOUND', 'Collection not found.');
  }

  const userIdStr = req.user._id.toString();
  const alreadyLiked = (col.likedBy ?? []).some((id) => id.toString() === userIdStr);
  if (alreadyLiked) {
    col.likedBy = col.likedBy.filter((id) => id.toString() !== userIdStr);
  } else {
    col.likedBy.push(req.user._id);
  }
  await col.save();

  if (!alreadyLiked) {
    await createNotification({
      recipient: col.owner,
      actor: req.user._id,
      type: 'collection_like',
      collection: col._id,
    });
  }

  res.json({ liked: !alreadyLiked, likesCount: col.likedBy.length });
}

// POST /api/collections
export async function createCollection(req, res) {
  const count = await UserCollection.countDocuments({ owner: req.user._id });
  if (count >= MAX_COLLECTIONS_PER_USER) {
    throw new ApiError(
      400,
      'LIMIT_REACHED',
      `You can create at most ${MAX_COLLECTIONS_PER_USER} collections.`
    );
  }
  const { name, description, visibility } = req.body;
  const col = await UserCollection.create({
    owner: req.user._id,
    name,
    description,
    visibility,
  });
  res.status(201).json(serializeCollection(col));
}

// PATCH /api/collections/:id
export async function updateCollection(req, res) {
  const col = await loadOwnedCollection(req.params.id, req.user._id);
  const { name, description, visibility, coverMetObjectId } = req.body;
  if (name !== undefined) col.name = name;
  if (description !== undefined) col.description = description;
  if (visibility !== undefined) col.visibility = visibility;
  if (coverMetObjectId !== undefined) {
    col.coverMetObjectId = coverMetObjectId;
    if (coverMetObjectId !== null) {
      // Choosing an artwork cover clears any custom uploaded cover
      col.coverImage = { data: undefined, contentType: undefined, updatedAt: null };
    }
  }
  await col.save();
  res.json(serializeCollection(col, req.user?._id));
}

// PUT /api/collections/:id/cover
export async function uploadCollectionCover(req, res) {
  const col = await loadOwnedCollection(req.params.id, req.user._id);
  const file = req.file;
  if (!file?.buffer) throw new ApiError(400, 'VALIDATION_ERROR', 'Please choose an image file.');
  const contentType = detectImageMime(file.buffer);
  if (!contentType) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Cover image must be a JPG, PNG, or WebP file.');
  }
  col.coverImage = { data: file.buffer, contentType, updatedAt: new Date() };
  col.coverMetObjectId = null;
  await col.save();
  res.json(serializeCollection(col, req.user?._id));
}

// DELETE /api/collections/:id/cover
export async function deleteCollectionCover(req, res) {
  const col = await loadOwnedCollection(req.params.id, req.user._id);
  col.coverImage = { data: undefined, contentType: undefined, updatedAt: null };
  col.coverMetObjectId = null;
  await col.save();
  res.json(serializeCollection(col, req.user?._id));
}

// DELETE /api/collections/:id
export async function deleteCollection(req, res) {
  const col = await loadOwnedCollection(req.params.id, req.user._id);
  await UserCollection.deleteOne({ _id: col._id });
  res.status(204).end();
}

// POST /api/collections/:id/items
export async function addCollectionItem(req, res) {
  const col = await loadOwnedCollection(req.params.id, req.user._id);
  const { metObjectId, title, artist, date, department, note } = req.body;

  const existing = col.items.find((i) => i.metObjectId === metObjectId);
  if (existing) {
    return res.json(serializeCollection(col));
  }
  if (col.items.length >= MAX_ITEMS_PER_COLLECTION) {
    throw new ApiError(
      400,
      'LIMIT_REACHED',
      `A collection can hold at most ${MAX_ITEMS_PER_COLLECTION} artworks.`
    );
  }
  col.items.unshift({
    metObjectId,
    title: title || 'Untitled',
    artist: artist || '',
    date: date || '',
    department: department || '',
    note: note || '',
    addedAt: new Date(),
  });
  await col.save();
  res.status(201).json(serializeCollection(col));
}

// PATCH /api/collections/:id/items/:metObjectId
export async function updateCollectionItem(req, res) {
  const col = await loadOwnedCollection(req.params.id, req.user._id);
  const metId = Number(req.params.metObjectId);
  const item = col.items.find((i) => i.metObjectId === metId);
  if (!item) throw new ApiError(404, 'NOT_FOUND', 'Artwork not found in this collection.');
  item.note = req.body.note;
  await col.save();
  res.json(serializeCollection(col, req.user?._id));
}

// DELETE /api/collections/:id/items/:metObjectId
export async function removeCollectionItem(req, res) {
  const col = await loadOwnedCollection(req.params.id, req.user._id);
  const metId = Number(req.params.metObjectId);
  const before = col.items.length;
  col.items = col.items.filter((i) => i.metObjectId !== metId);
  if (col.items.length === before) {
    throw new ApiError(404, 'NOT_FOUND', 'Artwork not found in this collection.');
  }
  if (col.coverMetObjectId === metId) col.coverMetObjectId = null;
  await col.save();
  res.json(serializeCollection(col, req.user?._id));
}

// POST /api/collections/:id/items/:metObjectId/move  body { targetCollectionId }
export async function moveCollectionItem(req, res) {
  const { targetCollectionId } = req.body;
  if (req.params.id === targetCollectionId) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Choose a different collection to move to.');
  }
  const [source, target] = await Promise.all([
    loadOwnedCollection(req.params.id, req.user._id),
    loadOwnedCollection(targetCollectionId, req.user._id),
  ]);

  const metId = Number(req.params.metObjectId);
  const itemIndex = source.items.findIndex((i) => i.metObjectId === metId);
  if (itemIndex === -1) {
    throw new ApiError(404, 'NOT_FOUND', 'Artwork not found in this collection.');
  }
  const [item] = source.items.splice(itemIndex, 1);
  if (source.coverMetObjectId === metId) source.coverMetObjectId = null;

  const alreadyInTarget = target.items.some((i) => i.metObjectId === metId);
  if (!alreadyInTarget) {
    if (target.items.length >= MAX_ITEMS_PER_COLLECTION) {
      throw new ApiError(
        400,
        'LIMIT_REACHED',
        `Target collection already has ${MAX_ITEMS_PER_COLLECTION} artworks.`
      );
    }
    target.items.unshift({
      metObjectId: item.metObjectId,
      title: item.title,
      artist: item.artist,
      date: item.date,
      department: item.department,
      note: item.note,
      addedAt: new Date(),
    });
  }

  await Promise.all([source.save(), target.save()]);
  res.json({
    source: serializeCollection(source),
    target: serializeCollection(target),
  });
}
