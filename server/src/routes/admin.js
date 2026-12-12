// Admin routes (/api/admin). Every route needs login + admin role.
// GET   /stats                     -> { users, exhibitions, published, comments, likes }
// GET   /users                     -> user list
// PATCH /users/:id/role            -> body { role }
// PATCH /exhibitions/:id/featured  -> body { featured }
import { Router } from 'express';
import * as c from '../controllers/admin.js';
import { auth } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { featuredSchema, roleSchema, usersQuerySchema } from '../validators/admin.js';

const router = Router();

router.use(auth, requireRole('admin'));

router.get('/stats', c.getStats);
router.get('/users', validate(usersQuerySchema, 'query'), c.listUsers);
router.patch('/users/:id/role', validate(roleSchema), c.updateUserRole);
router.patch('/exhibitions/:id/featured', validate(featuredSchema), c.setFeatured);

export default router;
