// Auth middleware. It reads "Authorization: Bearer <token>", checks the JWT and puts the user in req.user.
// auth: login is required (401 if not). optionalAuth: works for guests too.
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

function readToken(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

async function userFromToken(token) {
  try {
    const payload = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(payload.sub);
    if (!user || user.isActive === false) return null;
    return user;
  } catch {
    return null;
  }
}

export async function auth(req, res, next) {
  const token = readToken(req);
  if (!token) {
    return next(new ApiError(401, 'UNAUTHORIZED', 'Authentication required'));
  }
  const user = await userFromToken(token);
  if (!user) {
    return next(new ApiError(401, 'UNAUTHORIZED', 'Invalid or expired token'));
  }
  req.user = user;
  next();
}

export async function optionalAuth(req, res, next) {
  const token = readToken(req);
  if (token) {
    const user = await userFromToken(token);
    if (user) req.user = user;
  }
  next();
}
