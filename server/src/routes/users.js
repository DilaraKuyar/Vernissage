// The logged-in user's own account (/api/users). Every route needs login.
// GET    /me           -> { user, stats: { exhibitions, publishedExhibitions, photos } }
// PATCH  /me           body { username } -> { user } (409 if the username is taken)
// PATCH  /me/password  body { currentPassword, newPassword } -> 204 (400 if the current one is wrong)
// DELETE /me           body { password } -> 204, deletes everything the user made (not the last admin)
import { Router } from 'express';
import * as c from '../controllers/users.js';
import { auth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiters.js';
import { validate } from '../middleware/validate.js';
import { changePasswordSchema, deleteMeSchema, updateMeSchema } from '../validators/users.js';

const router = Router();

router.use(auth);

router.get('/me', c.getMe);
router.patch('/me', validate(updateMeSchema), c.updateMe);
// The password ones are limited like login, so the current password cannot be guessed quickly
router.patch('/me/password', authLimiter, validate(changePasswordSchema), c.changePassword);
router.delete('/me', authLimiter, validate(deleteMeSchema), c.deleteMe);

export default router;
