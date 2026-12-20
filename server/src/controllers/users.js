// The logged-in user's own account: profile with counts, avatar upload/delete, username & bio,
// liked exhibitions, password, and deleting the account.
// A wrong password answers 400 with a field error, not 401: 401 means "your login expired" to the client.
import bcrypt from 'bcryptjs';
import { Exhibition } from '../models/Exhibition.js';
import { Follow } from '../models/Follow.js';
import { Like } from '../models/Like.js';
import { User, normalizeSettings } from '../models/User.js';
import { UserArtwork } from '../models/UserArtwork.js';
import { deleteUserWithContent, isLastAdmin } from '../services/cleanup.js';
import { ApiError } from '../utils/ApiError.js';
import { publicUser, SALT_ROUNDS } from './auth.js';
import { canView, summary } from './exhibitions.js';

function fieldError(path, message) {
  return new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', [{ path, message }]);
}

// Checks magic bytes so only real raster images (JPEG, PNG, WebP) are stored as avatars.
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

// Loads the user with the password hash and checks the password, or throws a field error
async function userWithPassword(userId, password, field) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw new ApiError(404, 'NOT_FOUND', 'User not found');
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    throw fieldError(
      field,
      field === 'password' ? 'Password is incorrect' : 'Current password is incorrect'
    );
  }
  return user;
}

// GET /api/users/:id/avatar -> binary image
export async function getAvatar(req, res) {
  const user = await User.findById(req.params.id).select(
    '+avatar.data +avatar.contentType avatar.updatedAt'
  );
  if (!user?.avatar?.data) throw new ApiError(404, 'NOT_FOUND', 'Avatar not found');
  res.setHeader('Content-Type', user.avatar.contentType || 'image/jpeg');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(user.avatar.data);
}

// GET /api/users/me -> { user, stats: { exhibitions, publishedExhibitions, photos, likedExhibitions, followersCount, followingCount } }
export async function getMe(req, res) {
  const owner = req.user._id;
  const [
    exhibitions,
    publishedExhibitions,
    photos,
    likedExhibitions,
    followersCount,
    followingCount,
  ] = await Promise.all([
    Exhibition.countDocuments({ owner }),
    Exhibition.countDocuments({ owner, status: 'published' }),
    UserArtwork.countDocuments({ owner }),
    Like.countDocuments({ user: owner }),
    Follow.countDocuments({ following: owner }),
    Follow.countDocuments({ follower: owner }),
  ]);
  res.json({
    user: publicUser(req.user),
    stats: {
      exhibitions,
      publishedExhibitions,
      photos,
      likedExhibitions,
      followersCount,
      followingCount,
    },
  });
}

// GET /api/users/me/likes -> { items: ExhibitionSummary[] }
export async function getLikedExhibitions(req, res) {
  const likes = await Like.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .select('exhibition')
    .lean();

  if (likes.length === 0) return res.json({ items: [] });

  const ids = likes.map((like) => like.exhibition);
  const exhibitions = await Exhibition.find({ _id: { $in: ids }, status: 'published' }).populate(
    'owner',
    'username'
  );
  const byId = new Map(
    exhibitions
      .filter((ex) => canView(req.user, ex))
      .map((ex) => [ex._id.toString(), ex])
  );
  const ordered = ids.map((id) => byId.get(id.toString())).filter(Boolean);
  res.json({ items: ordered.map(summary) });
}

// PATCH /api/users/me  body { username?, bio? } -> { user }
export async function updateMe(req, res) {
  const { username, bio } = req.body;
  let dirty = false;

  if (username !== undefined && username !== req.user.username) {
    const taken = await User.exists({ username, _id: { $ne: req.user._id } });
    if (taken) {
      throw new ApiError(409, 'CONFLICT', 'username is already in use', [
        { path: 'username', message: 'This username is already taken' },
      ]);
    }
    req.user.username = username;
    dirty = true;
  }

  if (bio !== undefined && bio !== (req.user.bio ?? '')) {
    req.user.bio = bio;
    dirty = true;
  }

  if (dirty) await req.user.save();
  res.json({ user: publicUser(req.user) });
}

// PUT /api/users/me/avatar  multipart { avatar } -> { user }
export async function updateAvatar(req, res) {
  const file = req.file;
  if (!file?.buffer) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Please choose an image file.');
  }
  const contentType = detectImageMime(file.buffer);
  if (!contentType) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Profile picture must be a JPG, PNG, or WebP image.');
  }

  req.user.avatar = {
    data: file.buffer,
    contentType,
    updatedAt: new Date(),
  };
  await req.user.save();
  res.json({ user: publicUser(req.user) });
}

// DELETE /api/users/me/avatar -> { user }
export async function deleteAvatar(req, res) {
  req.user.avatar = { data: undefined, contentType: undefined, updatedAt: null };
  await req.user.save();
  res.json({ user: publicUser(req.user) });
}

// PATCH /api/users/me/password  body { currentPassword, newPassword } -> 204
export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;
  const user = await userWithPassword(req.user._id, currentPassword, 'currentPassword');
  user.passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await user.save();
  res.status(204).end();
}

// PATCH /api/users/me/settings -> { user }
export async function updateSettings(req, res) {
  const current = normalizeSettings(req.user.settings);
  const body = req.body;
  const next = {
    ...current,
    ...(body.profileVisibility !== undefined && { profileVisibility: body.profileVisibility }),
    ...(body.defaultCollectionVisibility !== undefined && {
      defaultCollectionVisibility: body.defaultCollectionVisibility,
    }),
    ...(body.defaultExhibitionVisibility !== undefined && {
      defaultExhibitionVisibility: body.defaultExhibitionVisibility,
    }),
    ...(body.allowFollows !== undefined && { allowFollows: body.allowFollows }),
    ...(body.showFollowLists !== undefined && { showFollowLists: body.showFollowLists }),
    ...(body.allowComments !== undefined && { allowComments: body.allowComments }),
    notifications: {
      ...current.notifications,
      ...(body.notifications ?? {}),
    },
  };

  req.user.settings = next;
  await req.user.save();
  res.json({ user: publicUser(req.user) });
}

// POST /api/users/me/deactivate  body { password } -> 204
// Temporarily hides the account and its content until the user logs back in.
export async function deactivateMe(req, res) {
  const user = await userWithPassword(req.user._id, req.body.password, 'password');

  if (await isLastAdmin(user)) {
    throw new ApiError(
      400,
      'LAST_ADMIN',
      'You are the only admin. Make another user an admin before deactivating your account.'
    );
  }

  user.isActive = false;
  user.deactivatedAt = new Date();
  await user.save();
  res.status(204).end();
}

// DELETE /api/users/me  body { password } -> 204
export async function deleteMe(req, res) {
  const user = await userWithPassword(req.user._id, req.body.password, 'password');

  if (await isLastAdmin(user)) {
    throw new ApiError(
      400,
      'LAST_ADMIN',
      'You are the only admin. Make another user an admin before deleting your account.'
    );
  }

  await deleteUserWithContent(user);
  res.status(204).end();
}
