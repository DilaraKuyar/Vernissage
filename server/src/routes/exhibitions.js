// Exhibition routes (/api/exhibitions)
// GET    /                               (public)        published exhibitions (q, sort, featured, page, limit)
// GET    /mine                           (user)          all my exhibitions, drafts too
// GET    /:id                            (public*)       detail (drafts only for owner/admin)
// POST   /                               (user)          new draft -> 201
// PATCH  /:id                            (owner, admin)  partial update (3 artworks needed to publish)
// DELETE /:id                            (owner, admin)  204, also deletes likes, comments, reactions
// POST   /:id/view                       (public)        viewsCount + 1
// POST   /:id/like                       (user)          like / unlike -> { liked, likesCount }
// POST   /:id/items/:itemKey/reactions   (public)        add / change / remove a reaction
// GET    /:id/comments                   (public)        comments, newest first
// POST   /:id/comments                   (user)          new comment -> 201
import { Router } from 'express';
import * as c from '../controllers/exhibitions.js';
import { auth, optionalAuth } from '../middleware/auth.js';
import {
  commentLimiter,
  publicActionLimiter,
  socialActionLimiter,
} from '../middleware/rateLimiters.js';
import { validate } from '../middleware/validate.js';
import { commentBodySchema, commentListQuerySchema } from '../validators/comments.js';
import {
  createExhibitionSchema,
  inviteUserSchema,
  listExhibitionsQuerySchema,
  reactionBodySchema,
  updateExhibitionSchema,
} from '../validators/exhibitions.js';

const router = Router();

router.get('/', validate(listExhibitionsQuerySchema, 'query'), c.listExhibitions);
router.get('/mine', auth, c.listMyExhibitions); // must be BEFORE /:id
router.get('/:id', optionalAuth, c.getExhibition);
router.post('/', auth, validate(createExhibitionSchema), c.createExhibition);
router.patch('/:id', auth, validate(updateExhibitionSchema), c.updateExhibition);
router.delete('/:id', auth, c.deleteExhibition);

router.post('/:id/invite-link', auth, socialActionLimiter, c.generateInviteLink);
router.delete('/:id/invite-link', auth, c.revokeInviteLink);
router.post('/:id/invites', auth, socialActionLimiter, validate(inviteUserSchema), c.addInvitedUser);
router.delete('/:id/invites/:userId', auth, c.removeInvitedUser);

router.post('/:id/view', publicActionLimiter, optionalAuth, c.addView);
router.post('/:id/like', auth, socialActionLimiter, c.toggleLike);
router.post(
  '/:id/items/:itemKey/reactions',
  publicActionLimiter,
  optionalAuth,
  validate(reactionBodySchema),
  c.reactToItem
);

router.get(
  '/:id/comments',
  optionalAuth,
  validate(commentListQuerySchema, 'query'),
  c.listComments
);
router.post('/:id/comments', auth, commentLimiter, validate(commentBodySchema), c.createComment);

export default router;
