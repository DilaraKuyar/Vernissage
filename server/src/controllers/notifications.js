// Notifications controller (/api/notifications): list, unread count, mark read, mark all read, delete.
import { Notification } from '../models/Notification.js';
import { formatNotification } from '../services/notifications.js';
import { ApiError } from '../utils/ApiError.js';

// GET /api/notifications?limit=30&unreadOnly=false
export async function listNotifications(req, res) {
  const parsedLimit = Number.parseInt(req.query.limit, 10);
  const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 60) : 30;
  const unreadOnly = req.query.unreadOnly === 'true';

  const filter = { recipient: req.user._id };
  if (unreadOnly) filter.read = false;

  const [rows, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('actor', 'username avatar.updatedAt')
      .populate('exhibition', 'title')
      .populate('userCollection', 'name'),
    Notification.countDocuments({ recipient: req.user._id, read: false }),
  ]);

  res.json({
    items: rows.map(formatNotification),
    unreadCount,
  });
}

// PATCH /api/notifications/:id/read
export async function markRead(req, res) {
  const doc = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user._id },
    { $set: { read: true } },
    { returnDocument: 'after' }
  );
  if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Notification not found');
  const unreadCount = await Notification.countDocuments({ recipient: req.user._id, read: false });
  res.json({ _id: doc._id, read: true, unreadCount });
}

// PATCH /api/notifications/read-all
export async function markAllRead(req, res) {
  await Notification.updateMany(
    { recipient: req.user._id, read: false },
    { $set: { read: true } }
  );
  res.json({ unreadCount: 0 });
}

// DELETE /api/notifications/:id
export async function deleteNotification(req, res) {
  const deleted = await Notification.findOneAndDelete({
    _id: req.params.id,
    recipient: req.user._id,
  });
  if (!deleted) throw new ApiError(404, 'NOT_FOUND', 'Notification not found');
  const unreadCount = await Notification.countDocuments({ recipient: req.user._id, read: false });
  res.json({ unreadCount });
}
