// Routes for Editorial Publishing Studio (/api/publications).
import { Router } from 'express';
import * as c from '../controllers/publications.js';
import { auth, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  assistPublicationSchema,
  createPublicationSchema,
  updatePublicationSchema,
} from '../validators/publications.js';

const router = Router();

router.get('/curator/:username', optionalAuth, c.listPublicByCurator);
router.get('/mine', auth, c.listMyPublications);
router.get('/:id', optionalAuth, c.getPublication);

router.use(auth);

router.post('/', validate(createPublicationSchema), c.createPublication);
router.patch('/:id', validate(updatePublicationSchema), c.updatePublication);
router.delete('/:id', c.deletePublication);
router.post('/:id/recompose', c.recomposePublication);
router.post('/:id/assist', validate(assistPublicationSchema), c.assistPublication);

export default router;
