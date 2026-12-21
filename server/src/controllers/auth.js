// Register, email verification (6-digit code + link), login and "me".
// Passwords are hashed with bcryptjs and tokens are signed with jsonwebtoken.
// New registrations require email verification before a session token is issued; pre-existing
// accounts created prior to email verification remain verified (emailVerified default: true).
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, avatarUrlOf, normalizeSettings } from '../models/User.js';
import { checkEmailDomain } from '../services/emailDomain.js';
import { sendPasswordResetEmail, sendVerificationEmail } from '../services/mailer.js';
import { ApiError } from '../utils/ApiError.js';

export const SALT_ROUNDS = 10;
export const VERIFICATION_TTL_MINUTES = 15;
export const VERIFICATION_RESEND_COOLDOWN_MS = 60 * 1000;
export const MAX_VERIFICATION_ATTEMPTS = 5;

export function generateVerificationCode() {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashVerificationCode(code) {
  return crypto.createHash('sha256').update(String(code).trim()).digest('hex');
}

export function codesMatch(storedHash, providedCode) {
  if (typeof storedHash !== 'string' || !storedHash || !providedCode) return false;
  const candidate = hashVerificationCode(providedCode);
  const a = Buffer.from(storedHash, 'utf8');
  const b = Buffer.from(candidate, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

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
    emailVerified: user.emailVerified !== false,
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

  // Reject domains that definitely cannot receive mail before creating an account
  if ((await checkEmailDomain(email)) === 'no-mail') {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', [
      { path: 'email', message: "This email domain doesn't seem to accept mail." },
    ]);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const code = generateVerificationCode();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + VERIFICATION_TTL_MINUTES * 60 * 1000);

  const user = await User.create({
    username,
    email,
    passwordHash,
    emailVerified: false,
    emailVerificationCodeHash: hashVerificationCode(code),
    emailVerificationExpiresAt: expiresAt,
    emailVerificationSentAt: now,
    emailVerificationAttempts: 0,
  });

  let delivery;
  try {
    delivery = await sendVerificationEmail({
      username: user.username,
      email: user.email,
      code,
      expiresMinutes: VERIFICATION_TTL_MINUTES,
    });
  } catch (err) {
    // Roll back the unverified account if the mail provider rejected delivery
    await User.deleteOne({ _id: user._id });
    throw err;
  }

  res.status(201).json({
    requiresVerification: true,
    email: user.email,
    message: 'We sent a 6-digit verification code to your email address.',
    ...(delivery.mode === 'dev-console' ? { devCode: code } : {}),
  });
}

export async function verifyEmail(req, res) {
  const { email, code } = req.body;

  const user = await User.findOne({ email }).select(
    '+emailVerificationCodeHash +emailVerificationExpiresAt +emailVerificationAttempts'
  );
  if (!user) {
    throw new ApiError(400, 'INVALID_CODE', 'Invalid or expired verification code.');
  }
  if (user.emailVerified !== false) {
    throw new ApiError(400, 'ALREADY_VERIFIED', 'This email is already verified. You can log in.');
  }
  if ((user.emailVerificationAttempts ?? 0) >= MAX_VERIFICATION_ATTEMPTS) {
    throw new ApiError(
      429,
      'TOO_MANY_ATTEMPTS',
      'Too many incorrect attempts. Please request a new verification code.'
    );
  }
  if (
    !user.emailVerificationCodeHash ||
    !user.emailVerificationExpiresAt ||
    Date.now() > new Date(user.emailVerificationExpiresAt).getTime()
  ) {
    throw new ApiError(
      400,
      'CODE_EXPIRED',
      'This verification code has expired. Please request a new code.'
    );
  }

  if (!codesMatch(user.emailVerificationCodeHash, code)) {
    user.emailVerificationAttempts = (user.emailVerificationAttempts ?? 0) + 1;
    await user.save();
    throw new ApiError(400, 'INVALID_CODE', 'Invalid verification code. Please check and try again.');
  }

  user.emailVerified = true;
  user.emailVerificationCodeHash = null;
  user.emailVerificationExpiresAt = null;
  user.emailVerificationSentAt = null;
  user.emailVerificationAttempts = 0;
  await user.save();

  res.json({ token: signToken(user), user: publicUser(user) });
}

export async function resendVerification(req, res) {
  const { email } = req.body;
  const user = await User.findOne({ email }).select('+emailVerificationSentAt');

  // Generic answer when email doesn't exist or is already verified (prevents account enumeration)
  if (!user || user.emailVerified !== false) {
    return res.json({
      message: 'If an unverified account exists for this email, a new code has been sent.',
    });
  }

  if (user.emailVerificationSentAt) {
    const elapsed = Date.now() - new Date(user.emailVerificationSentAt).getTime();
    if (elapsed < VERIFICATION_RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((VERIFICATION_RESEND_COOLDOWN_MS - elapsed) / 1000);
      throw new ApiError(
        429,
        'RATE_LIMITED',
        `Please wait ${waitSec} seconds before requesting a new code.`
      );
    }
  }

  const code = generateVerificationCode();
  const now = new Date();
  user.emailVerificationCodeHash = hashVerificationCode(code);
  user.emailVerificationExpiresAt = new Date(now.getTime() + VERIFICATION_TTL_MINUTES * 60 * 1000);
  user.emailVerificationSentAt = now;
  user.emailVerificationAttempts = 0;
  await user.save();

  const delivery = await sendVerificationEmail({
    username: user.username,
    email: user.email,
    code,
    expiresMinutes: VERIFICATION_TTL_MINUTES,
  });

  res.json({
    email: user.email,
    message: 'A new 6-digit verification code has been sent to your email.',
    ...(delivery.mode === 'dev-console' ? { devCode: code } : {}),
  });
}

export async function login(req, res) {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) {
    // We don't say which one was wrong (security)
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  }

  if (user.emailVerified === false) {
    throw new ApiError(
      403,
      'EMAIL_NOT_VERIFIED',
      'Please verify your email address before logging in.'
    );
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

async function assertValidResetCode(email, code) {
  const user = await User.findOne({ email }).select(
    '+passwordResetCodeHash +passwordResetExpiresAt +passwordResetAttempts'
  );
  if (!user) {
    throw new ApiError(400, 'INVALID_CODE', 'Invalid or expired reset code.');
  }
  if ((user.passwordResetAttempts ?? 0) >= MAX_VERIFICATION_ATTEMPTS) {
    throw new ApiError(
      429,
      'TOO_MANY_ATTEMPTS',
      'Too many incorrect attempts. Please request a new reset code.'
    );
  }
  if (
    !user.passwordResetCodeHash ||
    !user.passwordResetExpiresAt ||
    Date.now() > new Date(user.passwordResetExpiresAt).getTime()
  ) {
    throw new ApiError(
      400,
      'CODE_EXPIRED',
      'This reset code has expired. Please request a new code.'
    );
  }
  if (!codesMatch(user.passwordResetCodeHash, code)) {
    user.passwordResetAttempts = (user.passwordResetAttempts ?? 0) + 1;
    await user.save();
    throw new ApiError(400, 'INVALID_CODE', 'Invalid reset code. Please check and try again.');
  }
  return user;
}

export async function forgotPassword(req, res) {
  const { email } = req.body;
  const user = await User.findOne({ email }).select('+passwordResetSentAt');

  // Generic response when no account matches (prevents email enumeration)
  if (!user) {
    return res.json({
      message: 'If an account exists for this email, we sent a 6-digit password reset code.',
    });
  }

  if (user.passwordResetSentAt) {
    const elapsed = Date.now() - new Date(user.passwordResetSentAt).getTime();
    if (elapsed < VERIFICATION_RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((VERIFICATION_RESEND_COOLDOWN_MS - elapsed) / 1000);
      throw new ApiError(
        429,
        'RATE_LIMITED',
        `Please wait ${waitSec} seconds before requesting a new code.`
      );
    }
  }

  const code = generateVerificationCode();
  const now = new Date();
  user.passwordResetCodeHash = hashVerificationCode(code);
  user.passwordResetExpiresAt = new Date(now.getTime() + VERIFICATION_TTL_MINUTES * 60 * 1000);
  user.passwordResetSentAt = now;
  user.passwordResetAttempts = 0;
  await user.save();

  const delivery = await sendPasswordResetEmail({
    username: user.username,
    email: user.email,
    code,
    expiresMinutes: VERIFICATION_TTL_MINUTES,
  });

  res.json({
    email: user.email,
    message: 'We sent a 6-digit password reset code to your email address.',
    ...(delivery.mode === 'dev-console' ? { devCode: code } : {}),
  });
}

export async function verifyResetCode(req, res) {
  const { email, code } = req.body;
  await assertValidResetCode(email, code);
  res.json({ valid: true });
}

export async function resetPassword(req, res) {
  const { email, code, newPassword } = req.body;
  const user = await assertValidResetCode(email, code);

  user.passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  user.passwordResetCodeHash = null;
  user.passwordResetExpiresAt = null;
  user.passwordResetSentAt = null;
  user.passwordResetAttempts = 0;
  // Proving ownership of the email inbox also verifies the account email
  user.emailVerified = true;
  await user.save();

  res.json({ message: 'Your password has been updated. You can now log in.' });
}

export async function me(req, res) {
  res.json({ user: publicUser(req.user) });
}
