// Collection routes (/api/collection), all public
// GET /departments           -> Met departments (cached 24 hours)
// GET /search                -> query: q, departmentId, isHighlight, page, limit
// GET /objects/:metObjectId  -> all fields of one artwork
// GET /image/:metObjectId    -> query: size=small|large, the image itself (closed proxy)
import { Router } from 'express';
import * as c from '../controllers/collection.js';
import { validate } from '../middleware/validate.js';
import {
  imageQuerySchema,
  metObjectIdParamSchema,
  searchQuerySchema,
} from '../validators/collection.js';

const router = Router();

router.get('/departments', c.listDepartments);
router.get('/search', validate(searchQuerySchema, 'query'), c.searchCollection);
router.get('/objects/:metObjectId', validate(metObjectIdParamSchema, 'params'), c.getObject);
router.get(
  '/image/:metObjectId',
  validate(metObjectIdParamSchema, 'params'),
  validate(imageQuerySchema, 'query'),
  c.getImage
);

export default router;
