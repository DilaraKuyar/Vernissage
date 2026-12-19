// Exhibitions: create, list, edit, delete, views, likes, reactions and comments.
// Rules: at least 3 artworks to publish. When an exhibition is deleted, its likes, comments and
// reactions are deleted too. When an artwork is removed from an exhibition, its reactions are deleted.
import mongoose from 'mongoose';
import { Comment } from '../models/Comment.js';
import { Exhibition, itemKeyOf, MIN_ITEMS_TO_PUBLISH } from '../models/Exhibition.js';
import { Like } from '../models/Like.js';
import { Reaction, REACTION_TYPES } from '../models/Reaction.js';
import { UserArtwork, userArtworkImageUrl } from '../models/UserArtwork.js';
import { deleteExhibitionsWithActivity } from '../services/cleanup.js';
import { getObjects, toArtworkSummary } from '../services/metService.js';
import { ApiError } from '../utils/ApiError.js';
import { paginated } from '../utils/pagination.js';

const OWNER_FIELDS = 'username';

// ---------- Helpers ----------

async function loadExhibition(id) {
  const exhibition = await Exhibition.findById(id);
  if (!exhibition) throw new ApiError(404, 'NOT_FOUND', 'Exhibition not found');
  return exhibition;
}

function ownerIdOf(exhibition) {
  // owner can be a populated user or just an ObjectId
  return (exhibition.owner?._id ?? exhibition.owner).toString();
}

function isOwnerOrAdmin(user, exhibition) {
  if (!user) return false;
  return user.role === 'admin' || ownerIdOf(exhibition) === user._id.toString();
}

function canView(user, exhibition) {
  return exhibition.status === 'published' || isOwnerOrAdmin(user, exhibition);
}

// For other people a draft looks like it does not exist (404)
async function loadVisibleExhibition(id, user) {
  const exhibition = await loadExhibition(id);
  if (!canView(user, exhibition)) throw new ApiError(404, 'NOT_FOUND', 'Exhibition not found');
  return exhibition;
}

// Someone else's draft answers 404 like it does for GET, so changing or deleting it does not reveal that
// it exists; someone else's published exhibition (visible anyway) answers 403
function assertCanEdit(user, exhibition) {
  if (isOwnerOrAdmin(user, exhibition)) return;
  if (exhibition.status !== 'published') {
    throw new ApiError(404, 'NOT_FOUND', 'Exhibition not found');
  }
  throw new ApiError(403, 'FORBIDDEN', 'You can only change your own exhibitions');
}

// Checks that the artworks exist and that the user artworks belong to the exhibition owner
async function assertItemsValid(items, ownerId) {
  const metIds = items.filter((i) => i.source === 'met').map((i) => i.metObjectId);
  const userIds = items.filter((i) => i.source === 'user').map((i) => i.userArtworkId);

  if (userIds.length > 0) {
    const count = await UserArtwork.countDocuments({ _id: { $in: userIds }, owner: ownerId });
    if (count !== userIds.length) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Some of your artworks were not found');
    }
  }

  if (metIds.length > 0) {
    const found = await getObjects(metIds);
    if (found.length !== metIds.length) {
      const foundIds = new Set(found.map((a) => a.metObjectId));
      const missing = metIds.filter((id) => !foundIds.has(id));
      throw new ApiError(400, 'VALIDATION_ERROR', 'Some museum artworks are not available', {
        missing,
      });
    }
  }
}

function coverOf(items) {
  const firstMet = [...items].sort((a, b) => a.slot - b.slot).find((i) => i.source === 'met');
  return firstMet ? firstMet.metObjectId : null;
}

function coverImageUrl(exhibition) {
  return exhibition.coverMetObjectId
    ? `/api/collection/image/${exhibition.coverMetObjectId}?size=small`
    : null;
}

// List view: a light summary without the artworks (also used by the curator page)
export function summary(exhibition) {
  const obj = exhibition.toObject();
  delete obj.__v;
  delete obj.items;
  return {
    ...obj,
    itemsCount: exhibition.items.length,
    coverImageUrl: coverImageUrl(exhibition),
  };
}

// Raw exhibition as stored (used after create / update so the editor gets the item references back)
function plain(exhibition) {
  const obj = exhibition.toObject();
  delete obj.__v;
  return obj;
}

// ArtworkSummary for a user's photo artwork (plan section 6: artist = username)
function userArtworkSummary(artwork, styleTitles) {
  return {
    source: 'user',
    itemKey: `user:${artwork._id}`,
    userArtworkId: artwork._id,
    title: artwork.title,
    artist: artwork.owner?.username ?? '',
    date: '',
    department: '',
    styleMetObjectId: artwork.styleMetObjectId,
    styleTitle: styleTitles.get(artwork.styleMetObjectId) ?? null,
    imageUrl: userArtworkImageUrl(artwork),
  };
}

// Builds { [itemKey]: ArtworkSummary } for all items of an exhibition
async function loadArtworkSummaries(items) {
  const metIds = items.filter((i) => i.source === 'met').map((i) => i.metObjectId);
  const userIds = items.filter((i) => i.source === 'user').map((i) => i.userArtworkId);

  const userArtworks = userIds.length
    ? await UserArtwork.find({ _id: { $in: userIds } }).populate('owner', 'username')
    : [];
  const styleIds = userArtworks.map((a) => a.styleMetObjectId).filter(Boolean);
  const metArtworks =
    metIds.length || styleIds.length ? await getObjects([...metIds, ...styleIds]) : [];

  const styleTitles = new Map(metArtworks.map((a) => [a.metObjectId, a.title]));
  const byKey = new Map();
  for (const a of metArtworks) byKey.set(`met:${a.metObjectId}`, toArtworkSummary(a));
  for (const a of userArtworks) byKey.set(`user:${a._id}`, userArtworkSummary(a, styleTitles));
  return byKey;
}

function emptyCounts() {
  return Object.fromEntries(REACTION_TYPES.map((t) => [t, 0]));
}

// { 'met:123': { moving: 2, surprising: 0, thoughtful: 1 }, ... }
async function reactionCounts(exhibitionId, itemKey) {
  const match = { exhibition: new mongoose.Types.ObjectId(exhibitionId.toString()) };
  if (itemKey) match.itemKey = itemKey;
  const rows = await Reaction.aggregate([
    { $match: match },
    { $group: { _id: { itemKey: '$itemKey', type: '$type' }, count: { $sum: 1 } } },
  ]);
  const result = {};
  for (const row of rows) {
    result[row._id.itemKey] ??= emptyCounts();
    result[row._id.itemKey][row._id.type] = row.count;
  }
  return result;
}

function voterKeyFor(user, visitorId) {
  if (user) return `u:${user._id}`;
  if (visitorId) return `v:${visitorId}`;
  return null;
}

// ---------- Endpoints ----------

// GET /api/exhibitions
export async function listExhibitions(req, res) {
  const { q, sort, featured, page, limit } = req.validated.query;

  const filter = { status: 'published' };
  if (q) {
    // Substring match (case-insensitive) so partial queries like "d" or "de" find matching exhibitions
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { title: { $regex: escaped, $options: 'i' } },
      { description: { $regex: escaped, $options: 'i' } },
    ];
  }
  if (featured !== undefined) filter.featured = featured;

  const sortBy = {
    newest: { publishedAt: -1 },
    popular: { likesCount: -1, publishedAt: -1 },
  }[sort];

  const [total, exhibitions] = await Promise.all([
    Exhibition.countDocuments(filter),
    Exhibition.find(filter)
      .sort(sortBy)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('owner', OWNER_FIELDS),
  ]);

  res.json(paginated(exhibitions.map(summary), { page, limit, total }));
}

// GET /api/exhibitions/mine
export async function listMyExhibitions(req, res) {
  const exhibitions = await Exhibition.find({ owner: req.user._id }).sort({ updatedAt: -1 });
  res.json({ items: exhibitions.map(summary) });
}

// GET /api/exhibitions/:id  (exhibition detail, plan section 6)
export async function getExhibition(req, res) {
  const exhibition = await loadVisibleExhibition(req.params.id, req.user);
  await exhibition.populate('owner', OWNER_FIELDS);

  const visitorId =
    typeof req.query.visitorId === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(req.query.visitorId)
      ? req.query.visitorId
      : null;
  const voterKey = voterKeyFor(req.user, visitorId);

  const [artworks, counts, liked, mine] = await Promise.all([
    loadArtworkSummaries(exhibition.items),
    reactionCounts(exhibition._id),
    req.user ? Like.exists({ user: req.user._id, exhibition: exhibition._id }) : null,
    voterKey ? Reaction.find({ exhibition: exhibition._id, voterKey }) : [],
  ]);
  const myReactions = new Map(mine.map((r) => [r.itemKey, r.type]));

  // Items whose artwork no longer exists are skipped
  const items = [...exhibition.items]
    .sort((a, b) => a.slot - b.slot)
    .map((item) => {
      const key = itemKeyOf(item);
      const artwork = artworks.get(key);
      if (!artwork) return null;
      return {
        slot: item.slot,
        wallText: item.wallText,
        artwork,
        reactions: counts[key] ?? emptyCounts(),
        myReaction: myReactions.get(key) ?? null,
      };
    })
    .filter(Boolean);

  res.json({
    _id: exhibition._id,
    title: exhibition.title,
    description: exhibition.description,
    roomTheme: exhibition.roomTheme,
    status: exhibition.status,
    featured: exhibition.featured,
    likesCount: exhibition.likesCount,
    viewsCount: exhibition.viewsCount,
    likedByMe: Boolean(liked),
    canEdit: isOwnerOrAdmin(req.user, exhibition),
    coverMetObjectId: exhibition.coverMetObjectId,
    owner: { _id: exhibition.owner._id, username: exhibition.owner.username },
    items,
    createdAt: exhibition.createdAt,
    updatedAt: exhibition.updatedAt,
    publishedAt: exhibition.publishedAt,
  });
}

// POST /api/exhibitions  -> always created as a draft
export async function createExhibition(req, res) {
  const { title, description, roomTheme, items } = req.body;
  await assertItemsValid(items, req.user._id);

  const exhibition = await Exhibition.create({
    title,
    description,
    roomTheme,
    items,
    owner: req.user._id,
    status: 'draft',
    coverMetObjectId: coverOf(items),
  });

  res.status(201).json(plain(exhibition));
}

// PATCH /api/exhibitions/:id
export async function updateExhibition(req, res) {
  const exhibition = await loadExhibition(req.params.id);
  assertCanEdit(req.user, exhibition);

  const body = req.body;
  const nextItems = body.items ?? exhibition.items;
  const nextStatus = body.status ?? exhibition.status;

  if (nextStatus === 'published' && nextItems.length < MIN_ITEMS_TO_PUBLISH) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      `An exhibition needs at least ${MIN_ITEMS_TO_PUBLISH} artworks to be published`
    );
  }

  let removedKeys = [];
  if (body.items) {
    await assertItemsValid(body.items, exhibition.owner);
    const newKeys = new Set(body.items.map(itemKeyOf));
    removedKeys = exhibition.items.map(itemKeyOf).filter((key) => !newKeys.has(key));
    exhibition.items = body.items;
    exhibition.coverMetObjectId = coverOf(body.items);
  }

  // An explicit cover wins over the automatic one (must be one of the exhibition's Met artworks)
  if (body.coverMetObjectId !== undefined) {
    const isInExhibition = exhibition.items.some(
      (i) => i.source === 'met' && i.metObjectId === body.coverMetObjectId
    );
    if (body.coverMetObjectId !== null && !isInExhibition) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        'The cover must be one of the exhibition artworks'
      );
    }
    exhibition.coverMetObjectId = body.coverMetObjectId ?? coverOf(exhibition.items);
  }

  if (body.title !== undefined) exhibition.title = body.title;
  if (body.description !== undefined) exhibition.description = body.description;
  if (body.roomTheme !== undefined) exhibition.roomTheme = body.roomTheme;

  if (body.status && body.status !== exhibition.status) {
    exhibition.status = body.status;
    if (body.status === 'published') exhibition.publishedAt = new Date();
  }

  await exhibition.save();

  // Delete the reactions of artworks that were removed
  if (removedKeys.length > 0) {
    await Reaction.deleteMany({ exhibition: exhibition._id, itemKey: { $in: removedKeys } });
  }

  res.json(plain(exhibition));
}

// DELETE /api/exhibitions/:id
export async function deleteExhibition(req, res) {
  const exhibition = await loadExhibition(req.params.id);
  assertCanEdit(req.user, exhibition);

  await deleteExhibitionsWithActivity([exhibition._id]);

  res.status(204).end();
}

// POST /api/exhibitions/:id/view
export async function addView(req, res) {
  const exhibition = await Exhibition.findOneAndUpdate(
    { _id: req.params.id, status: 'published' },
    { $inc: { viewsCount: 1 } },
    { returnDocument: 'after' }
  );
  if (!exhibition) throw new ApiError(404, 'NOT_FOUND', 'Exhibition not found');
  res.json({ viewsCount: exhibition.viewsCount });
}

// POST /api/exhibitions/:id/like  -> like or unlike
export async function toggleLike(req, res) {
  const exhibition = await loadVisibleExhibition(req.params.id, req.user);
  if (exhibition.status !== 'published') {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Only published exhibitions can be liked');
  }
  const key = { user: req.user._id, exhibition: exhibition._id };

  const removed = await Like.findOneAndDelete(key);
  let liked;
  let delta;
  if (removed) {
    liked = false;
    delta = -1;
  } else {
    try {
      await Like.create(key);
      liked = true;
      delta = 1;
    } catch (err) {
      // Two requests at the same time: it is already liked
      if (err.code !== 11000) throw err;
      liked = true;
      delta = 0;
    }
  }

  const updated = await Exhibition.findByIdAndUpdate(
    exhibition._id,
    { $inc: { likesCount: delta } },
    { returnDocument: 'after' }
  );
  res.json({ liked, likesCount: Math.max(0, updated.likesCount) });
}

// POST /api/exhibitions/:id/items/:itemKey/reactions
// Same reaction again = remove it, a different reaction = change it.
export async function reactToItem(req, res) {
  const exhibition = await loadVisibleExhibition(req.params.id, req.user);
  const { itemKey } = req.params;
  const { type, visitorId } = req.body;

  if (!exhibition.items.some((item) => itemKeyOf(item) === itemKey)) {
    throw new ApiError(404, 'NOT_FOUND', 'This artwork is not in the exhibition');
  }

  const voterKey = voterKeyFor(req.user, visitorId);
  if (!voterKey) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Log in or send a visitorId to react');
  }

  const key = { exhibition: exhibition._id, itemKey, voterKey };
  const existing = await Reaction.findOne(key);
  let myReaction;

  if (existing && existing.type === type) {
    await existing.deleteOne();
    myReaction = null;
  } else if (existing) {
    existing.type = type;
    await existing.save();
    myReaction = type;
  } else {
    await Reaction.findOneAndUpdate(key, { $set: { type } }, { upsert: true });
    myReaction = type;
  }

  const counts = await reactionCounts(exhibition._id, itemKey);
  res.json({ counts: counts[itemKey] ?? emptyCounts(), myReaction });
}

// GET /api/exhibitions/:id/comments  -> newest first, with pages
export async function listComments(req, res) {
  const exhibition = await loadVisibleExhibition(req.params.id, req.user);
  const { page, limit } = req.validated.query;

  const filter = { exhibition: exhibition._id };
  const [total, comments] = await Promise.all([
    Comment.countDocuments(filter),
    Comment.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('author', 'username'),
  ]);

  res.json(paginated(comments, { page, limit, total }));
}

// POST /api/exhibitions/:id/comments
export async function createComment(req, res) {
  const exhibition = await loadVisibleExhibition(req.params.id, req.user);
  const comment = await Comment.create({
    exhibition: exhibition._id,
    author: req.user._id,
    text: req.body.text,
  });
  await comment.populate('author', 'username');
  res.status(201).json(comment);
}
