// Public curator pages and follow actions (/api/curators).
// GET    /:username?page&limit    (public*)  profile, follow counts, published public exhibitions
// POST   /:username/follow        (user)     follow curator
// DELETE /:username/follow        (user)     unfollow curator
// GET    /:username/followers     (public*)  list of followers
// GET    /:username/following     (public*)  list of users this curator follows
import { Router } from 'express';
import * as c from '../controllers/curators.js';
import { auth, optionalAuth } from '../middleware/auth.js';
import { socialActionLimiter } from '../middleware/rateLimiters.js';
import { validate } from '../middleware/validate.js';
import { curatorParamsSchema, curatorQuerySchema } from '../validators/curators.js';

const router = Router();

router.get(
  '/:username',
  optionalAuth,
  validate(curatorParamsSchema, 'params'),
  validate(curatorQuerySchema, 'query'),
  c.getCurator
);

router.post(
  '/:username/follow',
  auth,
  socialActionLimiter,
  validate(curatorParamsSchema, 'params'),
  c.followCurator
);
router.delete(
  '/:username/follow',
  auth,
  socialActionLimiter,
  validate(curatorParamsSchema, 'params'),
  c.unfollowCurator
);
router.get(
  '/:username/followers',
  optionalAuth,
  validate(curatorParamsSchema, 'params'),
  c.listFollowers
);
router.get(
  '/:username/following',
  optionalAuth,
  validate(curatorParamsSchema, 'params'),
  c.listFollowing
);

export default router;
