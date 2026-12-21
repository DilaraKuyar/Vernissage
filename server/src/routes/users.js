// Account routes (/api/users):
// GET    /:id/avatar   -> public profile picture binary (404 if none)
// GET    /me           -> { user, stats: { exhibitions, publishedExhibitions, photos, likedExhibitions } }
// GET    /me/likes     -> { items: ExhibitionSummary[] } (published exhibitions the user liked)
// PATCH  /me           body { username?, bio? } -> { user }
// PUT    /me/avatar    multipart { avatar } -> { user }
// DELETE /me/avatar    -> { user }
// PATCH  /me/password  body { currentPassword, newPassword } -> 204
// DELETE /me           body { password } -> 204
import { Router } from 'express';
import multer from 'multer';
import * as c from '../controllers/users.js';
import * as social from '../controllers/social.js';
import { auth } from '../middleware/auth.js';
import { authLimiter, uploadLimiter } from '../middleware/rateLimiters.js';
import { validate } from '../middleware/validate.js';
import { ApiError } from '../utils/ApiError.js';
import {
  changePasswordSchema,
  deleteMeSchema,
  updateMeSchema,
  updateSettingsSchema,
} from '../validators/users.js';

const MAX_AVATAR_BYTES = 512 * 1024; // 512 KB (client compresses avatars to ~256px JPEG)

const uploadAvatar = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_BYTES, files: 1 },
}).single('avatar');

function parseAvatarUpload(req, res, next) {
  uploadAvatar(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return next(new ApiError(413, 'FILE_TOO_LARGE', 'Profile picture must be at most 512 KB.'));
    }
    return next(new ApiError(400, 'INVALID_UPLOAD', err.message || 'Could not read avatar file.'));
  });
}

const router = Router();

// Public avatar image endpoint (no login needed so curator profiles and galleries can show it)
router.get('/:id/avatar', c.getAvatar);

router.use(auth);

router.get('/me', c.getMe);
router.get('/me/likes', c.getLikedExhibitions);
router.get('/me/following', social.getMyFollowing);
router.get('/me/followers', social.getMyFollowers);
router.get('/me/feed', social.getActivityFeed);
router.patch('/me', validate(updateMeSchema), c.updateMe);
router.patch('/me/settings', validate(updateSettingsSchema), c.updateSettings);
router.put('/me/avatar', uploadLimiter, parseAvatarUpload, c.updateAvatar);
router.delete('/me/avatar', c.deleteAvatar);
// The password ones are limited like login, so the current password cannot be guessed quickly
router.patch('/me/password', authLimiter, validate(changePasswordSchema), c.changePassword);
router.post('/me/deactivate', authLimiter, validate(deleteMeSchema), c.deactivateMe);
router.delete('/me', authLimiter, validate(deleteMeSchema), c.deleteMe);

export default router;
