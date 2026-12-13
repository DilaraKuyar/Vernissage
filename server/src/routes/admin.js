// Admin routes (/api/admin). Every route needs login + admin role.
// GET   /stats                     -> { users, exhibitions, published, comments, likes }
// GET   /users                     -> user list
// PATCH  /users/:id/role             -> body { role }
// DELETE /users/:id                  -> 204, deletes the user and everything they made
// PATCH  /exhibitions/:id/featured   -> body { featured }
// PATCH  /exhibitions/:id/unpublish  -> back to draft, not featured
// (Deleting an exhibition: DELETE /api/exhibitions/:id, which admins may use too.)
import { Router } from 'express';
import * as c from '../controllers/admin.js';
import { auth } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import {
  featuredSchema,
  idParamsSchema,
  roleSchema,
  usersQuerySchema,
} from '../validators/admin.js';

const router = Router();

router.use(auth, requireRole('admin'));

router.get('/stats', c.getStats);
router.get('/users', validate(usersQuerySchema, 'query'), c.listUsers);
router.patch('/users/:id/role', validate(roleSchema), c.updateUserRole);
router.delete('/users/:id', validate(idParamsSchema, 'params'), c.deleteUser);
router.patch('/exhibitions/:id/featured', validate(featuredSchema), c.setFeatured);
router.patch(
  '/exhibitions/:id/unpublish',
  validate(idParamsSchema, 'params'),
  c.unpublishExhibition
);

export default router;
