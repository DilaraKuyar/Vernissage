// The logged-in user's own account: profile with counts, username, password and deleting the account.
// A wrong password answers 400 with a field error, not 401: 401 means "your login expired" to the client.
import bcrypt from 'bcryptjs';
import { Exhibition } from '../models/Exhibition.js';
import { User } from '../models/User.js';
import { UserArtwork } from '../models/UserArtwork.js';
import {
  deleteActivityOfUser,
  deleteExhibitionsWithActivity,
  removeUserArtworksFromExhibitions,
} from '../services/cleanup.js';
import { ApiError } from '../utils/ApiError.js';
import { publicUser, SALT_ROUNDS } from './auth.js';

function fieldError(path, message) {
  return new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', [{ path, message }]);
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

// GET /api/users/me -> { user, stats: { exhibitions, publishedExhibitions, photos } }
export async function getMe(req, res) {
  const owner = req.user._id;
  const [exhibitions, publishedExhibitions, photos] = await Promise.all([
    Exhibition.countDocuments({ owner }),
    Exhibition.countDocuments({ owner, status: 'published' }),
    UserArtwork.countDocuments({ owner }),
  ]);
  res.json({ user: publicUser(req.user), stats: { exhibitions, publishedExhibitions, photos } });
}

// PATCH /api/users/me  body { username } -> { user }
export async function updateMe(req, res) {
  const { username } = req.body;
  if (username !== req.user.username) {
    const taken = await User.exists({ username, _id: { $ne: req.user._id } });
    if (taken) {
      throw new ApiError(409, 'CONFLICT', 'username is already in use', [
        { path: 'username', message: 'This username is already taken' },
      ]);
    }
    req.user.username = username;
    await req.user.save(); // a race with another request still ends in 409 (unique index)
  }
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

// DELETE /api/users/me  body { password } -> 204
// Deletes the user's exhibitions (with their likes, comments and reactions), their photos (taken off any
// wall), their likes, comments and reactions everywhere else (like counters go down), then the user.
export async function deleteMe(req, res) {
  const user = await userWithPassword(req.user._id, req.body.password, 'password');

  if (user.role === 'admin' && (await User.countDocuments({ role: 'admin' })) <= 1) {
    throw new ApiError(
      400,
      'LAST_ADMIN',
      'You are the only admin. Make another user an admin before deleting your account.'
    );
  }

  const ownExhibitions = await Exhibition.find({ owner: user._id }).distinct('_id');
  const photos = await UserArtwork.find({ owner: user._id }).distinct('_id');

  await deleteExhibitionsWithActivity(ownExhibitions);
  await removeUserArtworksFromExhibitions(photos);
  await UserArtwork.deleteMany({ _id: { $in: photos } });
  await deleteActivityOfUser(user._id);
  await user.deleteOne();

  res.status(204).end();
}
