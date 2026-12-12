// Rate limits: strict for login/register, per IP for views and reactions.
// They are turned off in tests (NODE_ENV=test).
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

function limiter(windowMs, limit) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => env.nodeEnv === 'test',
    handler: (req, res) => {
      res.status(429).json({
        error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again later' },
      });
    },
  });
}

// Register / login: max 20 tries in 15 minutes
export const authLimiter = limiter(15 * 60 * 1000, 20);

// Views and reactions: max 60 requests per minute
export const publicActionLimiter = limiter(60 * 1000, 60);
