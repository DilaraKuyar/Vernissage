// Comment routes (/api/comments)
// PATCH  /:id (author)        -> edit the text, edited = true
// DELETE /:id (author, admin) -> 204
// Listing and adding comments are under /api/exhibitions/:id/comments.
import { Router } from 'express';
import * as c from '../controllers/comments.js';
import { auth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { commentBodySchema } from '../validators/comments.js';

const router = Router();

router.patch('/:id', auth, validate(commentBodySchema), c.updateComment);
router.delete('/:id', auth, c.deleteComment);

export default router;
