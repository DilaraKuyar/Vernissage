// Auth routes (/api/auth)
// POST /register (public, rate limit) -> 201 { token, user }
// POST /login    (public, rate limit) -> { token, user }
// GET  /me       (user)               -> { user }
import { Router } from 'express';
import * as authController from '../controllers/auth.js';
import { auth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiters.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validators/auth.js';

const router = Router();

router.post('/register', authLimiter, validate(registerSchema), authController.register);
router.post('/login', authLimiter, validate(loginSchema), authController.login);
router.get('/me', auth, authController.me);

export default router;
