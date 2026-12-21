// Routes for personal artwork collections (/api/collections).
import { Router } from 'express';
import multer from 'multer';
import * as c from '../controllers/collections.js';
import { auth, optionalAuth } from '../middleware/auth.js';
import { socialActionLimiter, uploadLimiter } from '../middleware/rateLimiters.js';
import { validate } from '../middleware/validate.js';
import { ApiError } from '../utils/ApiError.js';
import {
  addCollectionItemSchema,
  createCollectionSchema,
  moveCollectionItemSchema,
  updateCollectionItemSchema,
  updateCollectionSchema,
} from '../validators/collections.js';

const MAX_COVER_BYTES = 1024 * 1024; // 1 MB

const uploadCover = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_COVER_BYTES, files: 1 },
}).single('cover');

function parseCoverUpload(req, res, next) {
  uploadCover(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return next(new ApiError(413, 'FILE_TOO_LARGE', 'Cover image must be at most 1 MB.'));
    }
    return next(new ApiError(400, 'INVALID_UPLOAD', err.message || 'Could not read cover image.'));
  });
}

const router = Router();

router.get('/curator/:username', optionalAuth, c.listPublicByCurator);
router.get('/mine', auth, c.listMyCollections);
router.get('/:id/cover', c.getCollectionCover);
router.get('/:id', optionalAuth, c.getCollection);

router.use(auth);

router.post('/', validate(createCollectionSchema), c.createCollection);
router.post('/:id/like', socialActionLimiter, c.toggleCollectionLike);
router.patch('/:id', validate(updateCollectionSchema), c.updateCollection);
router.put('/:id/cover', uploadLimiter, parseCoverUpload, c.uploadCollectionCover);
router.delete('/:id/cover', c.deleteCollectionCover);
router.delete('/:id', c.deleteCollection);

router.post('/:id/items', validate(addCollectionItemSchema), c.addCollectionItem);
router.patch('/:id/items/:metObjectId', validate(updateCollectionItemSchema), c.updateCollectionItem);
router.delete('/:id/items/:metObjectId', c.removeCollectionItem);
router.post(
  '/:id/items/:metObjectId/move',
  validate(moveCollectionItemSchema),
  c.moveCollectionItem
);

export default router;
