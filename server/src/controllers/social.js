// Social features: followers/following lists and personalized activity feed for followed curators.
// Privacy rule: only published PUBLIC exhibitions and PUBLIC collections ever appear in the feed.
import { Comment } from '../models/Comment.js';
import { Exhibition, PUBLIC_VISIBILITY_FILTER } from '../models/Exhibition.js';
import { Follow } from '../models/Follow.js';
import { Like } from '../models/Like.js';
import { User, avatarUrlOf } from '../models/User.js';
import { UserCollection, collectionCoverUrl } from '../models/UserCollection.js';

function isPublicPublishedExhibition(exhibition) {
  if (!exhibition || exhibition.status !== 'published') return false;
  return !exhibition.visibility || exhibition.visibility === 'public';
}

function actorSummary(user) {
  return {
    _id: user._id,
    username: user.username,
    bio: user.bio ?? '',
    avatarUrl: avatarUrlOf(user),
  };
}

function exhibitionCoverUrl(exhibition) {
  return exhibition?.coverMetObjectId
    ? `/api/collection/image/${exhibition.coverMetObjectId}?size=small`
    : null;
}

// Pure helper exported for unit testing: merges and filters public activity events chronologically.
export function buildFeedItems({
  exhibitions = [],
  collections = [],
  likes = [],
  comments = [],
  type = 'all',
  limit = 30,
}) {
  const events = [];

  for (const ex of exhibitions) {
    if (!isPublicPublishedExhibition(ex) || !ex.owner) continue;
    events.push({
      id: `exhibition:${ex._id}`,
      type: 'exhibition',
      createdAt: ex.publishedAt ?? ex.createdAt,
      actor: actorSummary(ex.owner),
      exhibition: {
        _id: ex._id,
        title: ex.title,
        description: ex.description ?? '',
        coverImageUrl: exhibitionCoverUrl(ex),
        itemsCount: ex.items?.length ?? 0,
        likesCount: ex.likesCount ?? 0,
      },
    });
  }

  for (const col of collections) {
    if (col.visibility !== 'public' || !col.owner) continue;
    events.push({
      id: `collection:${col._id}`,
      type: 'collection',
      createdAt: col.updatedAt ?? col.createdAt,
      actor: actorSummary(col.owner),
      collection: {
        _id: col._id,
        name: col.name,
        description: col.description ?? '',
        coverUrl: collectionCoverUrl(col),
        itemsCount: col.items?.length ?? 0,
      },
    });
  }

  for (const like of likes) {
    if (!like.user || !isPublicPublishedExhibition(like.exhibition)) continue;
    events.push({
      id: `like:${like._id}`,
      type: 'like',
      createdAt: like.createdAt,
      actor: actorSummary(like.user),
      exhibition: {
        _id: like.exhibition._id,
        title: like.exhibition.title,
        coverImageUrl: exhibitionCoverUrl(like.exhibition),
      },
    });
  }

  for (const comment of comments) {
    if (!comment.author || !isPublicPublishedExhibition(comment.exhibition)) continue;
    events.push({
      id: `comment:${comment._id}`,
      type: 'comment',
      createdAt: comment.createdAt,
      actor: actorSummary(comment.author),
      text: comment.text,
      exhibition: {
        _id: comment.exhibition._id,
        title: comment.exhibition.title,
        coverImageUrl: exhibitionCoverUrl(comment.exhibition),
      },
    });
  }

  const filtered =
    type === 'all'
      ? events
      : type === 'interaction'
        ? events.filter((e) => e.type === 'like' || e.type === 'comment')
        : events.filter((e) => e.type === type);

  filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return filtered.slice(0, limit);
}

// Helper shared with curators.js: maps Follow rows to user summaries with isFollowing flag for viewer.
export async function serializeFollowList(rows, userField, viewerId) {
  const valid = rows.filter((row) => row[userField] && typeof row[userField] === 'object');
  let viewerFollowingSet = new Set();
  if (viewerId && valid.length > 0) {
    const targetIds = valid.map((row) => row[userField]._id);
    const mine = await Follow.find({
      follower: viewerId,
      following: { $in: targetIds },
    })
      .select('following')
      .lean();
    viewerFollowingSet = new Set(mine.map((m) => m.following.toString()));
  }

  return valid.map((row) => {
    const u = row[userField];
    return {
      ...actorSummary(u),
      followedAt: row.createdAt,
      isFollowing: viewerId ? viewerFollowingSet.has(u._id.toString()) : false,
    };
  });
}

// GET /api/users/me/following
export async function getMyFollowing(req, res) {
  const rows = await Follow.find({ follower: req.user._id })
    .sort({ createdAt: -1 })
    .populate('following', 'username bio avatar.updatedAt');

  const items = rows
    .filter((row) => row.following)
    .map((row) => ({
      ...actorSummary(row.following),
      followedAt: row.createdAt,
      isFollowing: true,
    }));

  res.json({ items, total: items.length });
}

// GET /api/users/me/followers
export async function getMyFollowers(req, res) {
  const rows = await Follow.find({ following: req.user._id })
    .sort({ createdAt: -1 })
    .populate('follower', 'username bio avatar.updatedAt');

  const items = await serializeFollowList(rows, 'follower', req.user._id);
  res.json({ items, total: items.length });
}

// Suggest active curators (with published public exhibitions) the user does not follow yet.
async function loadSuggestedCurators(userId, excludeIds = []) {
  const blocked = [userId, ...excludeIds];
  const topOwners = await Exhibition.aggregate([
    {
      $match: {
        status: 'published',
        ...PUBLIC_VISIBILITY_FILTER,
        owner: { $nin: blocked },
      },
    },
    { $group: { _id: '$owner', exhibitionsCount: { $sum: 1 } } },
    { $sort: { exhibitionsCount: -1 } },
    { $limit: 6 },
  ]);

  if (topOwners.length === 0) return [];

  const ownerIds = topOwners.map((row) => row._id);
  const countsMap = new Map(topOwners.map((row) => [row._id.toString(), row.exhibitionsCount]));
  const [users, followerCounts] = await Promise.all([
    User.find({ _id: { $in: ownerIds } }).select('username bio avatar.updatedAt'),
    Follow.aggregate([
      { $match: { following: { $in: ownerIds } } },
      { $group: { _id: '$following', count: { $sum: 1 } } },
    ]),
  ]);

  const followersMap = new Map(followerCounts.map((r) => [r._id.toString(), r.count]));
  const byId = new Map(users.map((u) => [u._id.toString(), u]));

  return ownerIds
    .map((id) => byId.get(id.toString()))
    .filter(Boolean)
    .map((u) => ({
      ...actorSummary(u),
      exhibitionsCount: countsMap.get(u._id.toString()) ?? 0,
      followersCount: followersMap.get(u._id.toString()) ?? 0,
      isFollowing: false,
    }));
}

// GET /api/users/me/feed?type=all|exhibition|collection|interaction|like|comment&limit=30
export async function getActivityFeed(req, res) {
  const rawType = typeof req.query.type === 'string' ? req.query.type : 'all';
  const type = ['all', 'exhibition', 'collection', 'interaction', 'like', 'comment'].includes(
    rawType
  )
    ? rawType
    : 'all';
  const parsedLimit = Number.parseInt(req.query.limit, 10);
  const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 60) : 30;

  const follows = await Follow.find({ follower: req.user._id }).select('following').lean();
  const followingIds = follows.map((f) => f.following);

  if (followingIds.length === 0) {
    const suggestedCurators = await loadSuggestedCurators(req.user._id, []);
    return res.json({ items: [], followingCount: 0, suggestedCurators });
  }

  const perSource = 25;
  const [exhibitions, collections, likes, comments, suggestedCurators] = await Promise.all([
    Exhibition.find({
      owner: { $in: followingIds },
      status: 'published',
      ...PUBLIC_VISIBILITY_FILTER,
    })
      .sort({ publishedAt: -1 })
      .limit(perSource)
      .populate('owner', 'username bio avatar.updatedAt'),
    UserCollection.find({
      owner: { $in: followingIds },
      visibility: 'public',
    })
      .sort({ updatedAt: -1 })
      .limit(perSource)
      .populate('owner', 'username bio avatar.updatedAt'),
    Like.find({ user: { $in: followingIds } })
      .sort({ createdAt: -1 })
      .limit(perSource)
      .populate('user', 'username bio avatar.updatedAt')
      .populate('exhibition', 'title status visibility coverMetObjectId'),
    Comment.find({ author: { $in: followingIds } })
      .sort({ createdAt: -1 })
      .limit(perSource)
      .populate('author', 'username bio avatar.updatedAt')
      .populate('exhibition', 'title status visibility coverMetObjectId'),
    loadSuggestedCurators(req.user._id, followingIds),
  ]);

  const items = buildFeedItems({ exhibitions, collections, likes, comments, type, limit });
  res.json({ items, followingCount: followingIds.length, suggestedCurators });
}
