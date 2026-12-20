// Notification routes (/api/notifications). All require authentication.
import { Router } from 'express';
import * as c from '../controllers/notifications.js';
import { auth } from '../middleware/auth.js';

const router = Router();

router.use(auth);

router.get('/', c.listNotifications);
router.patch('/read-all', c.markAllRead); // must be BEFORE /:id/read
router.patch('/:id/read', c.markRead);
router.delete('/:id', c.deleteNotification);

export default router;
