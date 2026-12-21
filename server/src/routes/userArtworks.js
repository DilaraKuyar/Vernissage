// User artwork routes (/api/user-artworks)
// POST   /             (user)          multipart/form-data: image (JPEG max 1 MB), optional original (the
//                                      1024 px photo, JPEG max 1 MB) and settings; max 20 per user -> 201
// GET    /mine         (user)          my artworks (without the image data, with imageUrl)
// PATCH  /:id          (owner only)    new image / settings / style / title; the id stays the same
// GET    /:id/image    (public)        the image itself (cached for one day; imageUrl has ?v=<updatedAt>)
// GET    /:id/original (owner only)    the saved original photo, for editing (admins cannot see it)
// GET    /:id/usage (owner, admin)  exhibitions that use it and which would go back to draft on delete
// DELETE /:id       (owner, admin)  204, also removed from exhibitions; a published one left with fewer
//                                   than 3 artworks goes back to draft
import { Router } from 'express';
import multer from 'multer';
import * as c from '../controllers/userArtworks.js';
import { auth } from '../middleware/auth.js';
import { uploadLimiter } from '../middleware/rateLimiters.js';
import { validate } from '../middleware/validate.js';
import { MAX_IMAGE_BYTES } from '../models/UserArtwork.js';
import { ApiError } from '../utils/ApiError.js';
import { updateUserArtworkSchema, uploadUserArtworkSchema } from '../validators/userArtworks.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 2 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== 'image/jpeg') {
      return cb(new ApiError(400, 'VALIDATION_ERROR', 'Only JPEG images are allowed'));
    }
    cb(null, true);
  },
});

const fields = upload.fields([
  { name: 'image', maxCount: 1 },
  { name: 'original', maxCount: 1 },
]);

// Turns upload errors into our normal 400 error: multer limits (for example a file over 1 MB)
// and broken multipart bodies that multer cannot read. Our own ApiErrors (JPEG only) pass as they are.
function uploadImage(req, res, next) {
  fields(req, res, (err) => {
    if (!err) return next();
    if (err instanceof ApiError) return next(err);
    const message =
      err.code === 'LIMIT_FILE_SIZE' ? 'Image must be at most 1 MB' : 'Invalid file upload';
    next(new ApiError(400, 'VALIDATION_ERROR', message));
  });
}

const router = Router();

router.post('/', auth, uploadLimiter, uploadImage, validate(uploadUserArtworkSchema), c.uploadUserArtwork);
router.get('/mine', auth, c.listMyArtworks);
router.patch('/:id', auth, uploadLimiter, uploadImage, validate(updateUserArtworkSchema), c.updateUserArtwork);
router.get('/:id/image', c.getArtworkImage);
router.get('/:id/original', auth, c.getArtworkOriginal);
router.get('/:id/usage', auth, c.getArtworkUsage);
router.delete('/:id', auth, c.deleteUserArtwork);

export default router;
