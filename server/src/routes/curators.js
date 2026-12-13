// Public curator pages (/api/curators). No login needed.
// GET /:username?page&limit -> { curator: { username, bio, memberSince }, exhibitions: { items, ... } }
//   Only published exhibitions; 404 if there is no such user.
import { Router } from 'express';
import * as c from '../controllers/curators.js';
import { validate } from '../middleware/validate.js';
import { curatorParamsSchema, curatorQuerySchema } from '../validators/curators.js';

const router = Router();

router.get(
  '/:username',
  validate(curatorParamsSchema, 'params'),
  validate(curatorQuerySchema, 'query'),
  c.getCurator
);

export default router;
