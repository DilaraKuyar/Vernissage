// Notification model: stores user notifications for social & gallery events.
import mongoose from 'mongoose';
import { DATA_LIMITS } from '../config/limits.js';

export const NOTIFICATION_TYPES = [
  'follow',
  'comment',
  'exhibition_like',
  'collection_like',
  'new_exhibition',
  'private_invite',
];

const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    exhibition: { type: mongoose.Schema.Types.ObjectId, ref: 'Exhibition', default: null },
    userCollection: { type: mongoose.Schema.Types.ObjectId, ref: 'UserCollection', default: null },
    message: { type: String, trim: true, maxlength: 240, default: '' },
    read: { type: Boolean, default: false, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

notificationSchema.index({ recipient: 1, read: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, createdAt: -1 });
// Automatically expire old notifications after 90 days so the collection never grows unbounded
notificationSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: DATA_LIMITS.notificationTtlSeconds }
);

export const Notification = mongoose.model('Notification', notificationSchema);
