// Auth routes (/api/auth)
// POST /register             (public, rate limit) -> 201 { requiresVerification, email, message }
// POST /verify-email         (public, rate limit) -> { token, user }
// POST /resend-verification  (public, rate limit) -> { message }
// POST /login                (public, rate limit) -> { token, user } (403 EMAIL_NOT_VERIFIED if unverified)
// GET  /me                   (user)               -> { user }
import { Router } from 'express';
import * as authController from '../controllers/auth.js';
import { auth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiters.js';
import { validate } from '../middleware/validate.js';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  verifyResetCodeSchema,
} from '../validators/auth.js';

const router = Router();

router.post('/register', authLimiter, validate(registerSchema), authController.register);
router.post('/verify-email', authLimiter, validate(verifyEmailSchema), authController.verifyEmail);
router.post(
  '/resend-verification',
  authLimiter,
  validate(resendVerificationSchema),
  authController.resendVerification
);
router.post('/login', authLimiter, validate(loginSchema), authController.login);
router.post(
  '/forgot-password',
  authLimiter,
  validate(forgotPasswordSchema),
  authController.forgotPassword
);
router.post(
  '/verify-reset-code',
  authLimiter,
  validate(verifyResetCodeSchema),
  authController.verifyResetCode
);
router.post(
  '/reset-password',
  authLimiter,
  validate(resetPasswordSchema),
  authController.resetPassword
);
router.get('/me', auth, authController.me);

export default router;
