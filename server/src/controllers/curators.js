// Public curator page: who the curator is, follower/following counts, and their published public
// exhibitions. Enforces profile visibility, follow permissions, and account activation state.
import { DATA_LIMITS } from '../config/limits.js';
import { Exhibition, PUBLIC_VISIBILITY_FILTER } from '../models/Exhibition.js';
import { Follow } from '../models/Follow.js';
import { User, avatarUrlOf, normalizeSettings } from '../models/User.js';
import { createNotification } from '../services/notifications.js';
import { ApiError } from '../utils/ApiError.js';
import { paginated } from '../utils/pagination.js';
import { summary } from './exhibitions.js';
import { serializeFollowList } from './social.js';

async function findCuratorOrThrow(username) {
  const user = await User.findOne({ username }).select(
    'username bio createdAt isActive settings avatar.updatedAt'
  );
  if (!user || user.isActive === false) {
    throw new ApiError(404, 'NOT_FOUND', 'Curator not found');
  }
  return user;
}

function isSelfOrAdmin(viewer, target) {
  if (!viewer) return false;
  return viewer.role === 'admin' || viewer._id.toString() === target._id.toString();
}

// GET /api/curators/:username?page&limit
export async function getCurator(req, res) {
  const { username } = req.validated.params;
  const { page, limit } = req.validated.query;

  const user = await findCuratorOrThrow(username);
  const settings = normalizeSettings(user.settings);
  const selfOrAdmin = isSelfOrAdmin(req.user, user);

  if (!selfOrAdmin && settings.profileVisibility === 'private') {
    throw new ApiError(404, 'NOT_FOUND', 'Curator not found');
  }

  const [followersCount, followingCount, isFollowingDoc] = await Promise.all([
    Follow.countDocuments({ following: user._id }),
    Follow.countDocuments({ follower: user._id }),
    req.user && req.user._id.toString() !== user._id.toString()
      ? Follow.exists({ follower: req.user._id, following: user._id })
      : null,
  ]);
  const isFollowing = Boolean(isFollowingDoc);

  // Followers-only profile viewed by a non-follower: hide bio, exhibitions, and follow lists,
  // while still letting them click Follow if the curator accepts followers.
  if (!selfOrAdmin && settings.profileVisibility === 'followers' && !isFollowing) {
    return res.json({
      curator: {
        _id: user._id,
        username: user.username,
        bio: '',
        avatarUrl: avatarUrlOf(user),
        memberSince: user.createdAt,
        followersCount,
        followingCount,
        isFollowing: false,
        profileVisibility: settings.profileVisibility,
        profileLocked: true,
        allowFollows: settings.allowFollows,
        showFollowLists: false,
      },
      exhibitions: paginated([], { page: 1, limit, total: 0 }),
    });
  }

  const filter = { owner: user._id, status: 'published', ...PUBLIC_VISIBILITY_FILTER };
  const [total, exhibitions] = await Promise.all([
    Exhibition.countDocuments(filter),
    Exhibition.find(filter)
      .sort({ publishedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('owner', 'username'),
  ]);

  res.json({
    curator: {
      _id: user._id,
      username: user.username,
      bio: user.bio ?? '',
      avatarUrl: avatarUrlOf(user),
      memberSince: user.createdAt,
      followersCount,
      followingCount,
      isFollowing,
      profileVisibility: settings.profileVisibility,
      profileLocked: false,
      allowFollows: settings.allowFollows,
      showFollowLists: selfOrAdmin || settings.showFollowLists,
    },
    exhibitions: paginated(exhibitions.map(summary), { page, limit, total }),
  });
}

// POST /api/curators/:username/follow -> { following: true, followersCount }
export async function followCurator(req, res) {
  const target = await findCuratorOrThrow(req.validated.params.username);
  if (target._id.toString() === req.user._id.toString()) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'You cannot follow yourself');
  }
  const settings = normalizeSettings(target.settings);
  if (settings.profileVisibility === 'private') {
    throw new ApiError(404, 'NOT_FOUND', 'Curator not found');
  }
  if (!settings.allowFollows) {
    throw new ApiError(403, 'FORBIDDEN', 'This curator is not accepting new followers');
  }

  const alreadyFollowing = await Follow.exists({ follower: req.user._id, following: target._id });
  if (!alreadyFollowing) {
    const followingCount = await Follow.countDocuments({ follower: req.user._id });
    if (followingCount >= DATA_LIMITS.maxFollowingPerUser) {
      throw new ApiError(
        400,
        'LIMIT_REACHED',
        `You can follow at most ${DATA_LIMITS.maxFollowingPerUser} curators.`
      );
    }
  }

  let created = false;
  try {
    await Follow.create({ follower: req.user._id, following: target._id });
    created = true;
  } catch (err) {
    if (err.code !== 11000) throw err; // already following (idempotent)
  }

  if (created) {
    await createNotification({
      recipient: target._id,
      actor: req.user._id,
      type: 'follow',
    });
  }

  const followersCount = await Follow.countDocuments({ following: target._id });
  res.json({ following: true, followersCount });
}

// DELETE /api/curators/:username/follow -> { following: false, followersCount }
export async function unfollowCurator(req, res) {
  const target = await findCuratorOrThrow(req.validated.params.username);
  await Follow.deleteOne({ follower: req.user._id, following: target._id });
  const followersCount = await Follow.countDocuments({ following: target._id });
  res.json({ following: false, followersCount });
}

async function assertCanViewFollowLists(viewer, target) {
  if (isSelfOrAdmin(viewer, target)) return;
  const settings = normalizeSettings(target.settings);
  if (settings.profileVisibility === 'private') {
    throw new ApiError(404, 'NOT_FOUND', 'Curator not found');
  }
  if (!settings.showFollowLists) {
    throw new ApiError(403, 'FORBIDDEN', 'This curator has hidden their follower lists');
  }
  if (settings.profileVisibility === 'followers') {
    const follows = viewer
      ? await Follow.exists({ follower: viewer._id, following: target._id })
      : null;
    if (!follows) {
      throw new ApiError(403, 'FORBIDDEN', 'Follow this curator to view their connections');
    }
  }
}

// GET /api/curators/:username/followers -> { items, total }
export async function listFollowers(req, res) {
  const target = await findCuratorOrThrow(req.validated.params.username);
  await assertCanViewFollowLists(req.user, target);
  const rows = await Follow.find({ following: target._id })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate('follower', 'username bio avatar.updatedAt');

  const items = await serializeFollowList(rows, 'follower', req.user?._id);
  const total = await Follow.countDocuments({ following: target._id });
  res.json({ items, total });
}

// GET /api/curators/:username/following -> { items, total }
export async function listFollowing(req, res) {
  const target = await findCuratorOrThrow(req.validated.params.username);
  await assertCanViewFollowLists(req.user, target);
  const rows = await Follow.find({ follower: target._id })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate('following', 'username bio avatar.updatedAt');

  const items = await serializeFollowList(rows, 'following', req.user?._id);
  const total = await Follow.countDocuments({ follower: target._id });
  res.json({ items, total });
}
