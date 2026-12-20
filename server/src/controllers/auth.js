// Register, login and "me". Passwords are hashed with bcryptjs and tokens are made with jsonwebtoken.
// We never send passwordHash back. Emails arrive trimmed and in lower case (validators/auth.js).
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, avatarUrlOf, normalizeSettings } from '../models/User.js';
import { checkEmailDomain } from '../services/emailDomain.js';
import { ApiError } from '../utils/ApiError.js';

export const SALT_ROUNDS = 10;

function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

export function publicUser(user) {
  return {
    _id: user._id,
    username: user.username,
    email: user.email,
    role: user.role,
    bio: user.bio ?? '',
    avatarUrl: avatarUrlOf(user),
    isActive: user.isActive !== false,
    settings: normalizeSettings(user.settings),
    createdAt: user.createdAt,
  };
}

export async function register(req, res) {
  const { username, email, password } = req.body;

  const existing = await User.findOne({ $or: [{ email }, { username }] });
  if (existing) {
    const field = existing.email === email ? 'email' : 'username';
    throw new ApiError(409, 'CONFLICT', `${field} is already in use`);
  }

  // No verification email: we only check that the domain can receive mail at all.
  // If DNS is slow or fails ('unknown'), the registration goes ahead.
  if ((await checkEmailDomain(email)) === 'no-mail') {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', [
      { path: 'email', message: "This email domain doesn't seem to accept mail." },
    ]);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await User.create({ username, email, passwordHash });

  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}

export async function login(req, res) {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) {
    // We don't say which one was wrong (security)
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  }

  let reactivated = false;
  if (user.isActive === false) {
    user.isActive = true;
    user.deactivatedAt = null;
    await user.save();
    reactivated = true;
  }

  res.json({ token: signToken(user), user: publicUser(user), reactivated });
}

export async function me(req, res) {
  res.json({ user: publicUser(req.user) });
}
