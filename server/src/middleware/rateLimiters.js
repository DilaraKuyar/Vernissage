// Rate limits: protects auth, public actions, writes, comments, social actions, and file uploads
// against automated spam and unbounded data ingestion. Turned off in tests (NODE_ENV=test).
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

function limiter(windowMs, limit, extra = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: (req) => env.nodeEnv === 'test' || (extra.skip ? extra.skip(req) : false),
    handler: (req, res) => {
      res.status(429).json({
        error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again later' },
      });
    },
  });
}

// Register / login / password / verification: max 20 tries per 15 minutes
export const authLimiter = limiter(15 * 60 * 1000, 20);

// Views and reactions: max 60 requests per minute
export const publicActionLimiter = limiter(60 * 1000, 60);

// Global mutating-request limiter across /api (POST, PUT, PATCH, DELETE): max 120 writes / 15 min
export const apiWriteLimiter = limiter(15 * 60 * 1000, 120, {
  skip: (req) => req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS',
});

// Comment creation: max 15 comments per 5 minutes
export const commentLimiter = limiter(5 * 60 * 1000, 15);

// File uploads (avatar, collection cover, PhotoStudio images): max 20 uploads per 15 minutes
export const uploadLimiter = limiter(15 * 60 * 1000, 20);

// Follow / like / invite mutations: max 40 actions per 5 minutes
export const socialActionLimiter = limiter(5 * 60 * 1000, 40);
