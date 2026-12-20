// UserCollection model: personal artwork boards/collections curated by a user.
// Supports name, description, public/private visibility, custom uploaded cover image or artwork cover,
// and saved Met artworks with per-artwork notes that can be edited, removed, or moved between collections.
import mongoose from 'mongoose';

export const MAX_COLLECTIONS_PER_USER = 30;
export const MAX_ITEMS_PER_COLLECTION = 100;

const savedItemSchema = new mongoose.Schema(
  {
    metObjectId: { type: Number, required: true },
    title: { type: String, trim: true, maxlength: 200, default: 'Untitled' },
    artist: { type: String, trim: true, maxlength: 200, default: '' },
    date: { type: String, trim: true, maxlength: 100, default: '' },
    department: { type: String, trim: true, maxlength: 120, default: '' },
    note: { type: String, trim: true, maxlength: 300, default: '' },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userCollectionSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    visibility: { type: String, enum: ['public', 'private'], default: 'private', index: true },
    coverMetObjectId: { type: Number, default: null },
    coverImage: {
      data: { type: Buffer, select: false },
      contentType: { type: String, select: false },
      updatedAt: { type: Date, default: null },
    },
    items: {
      type: [savedItemSchema],
      default: [],
      validate: {
        validator: (items) => items.length <= MAX_ITEMS_PER_COLLECTION,
        message: `A collection can hold at most ${MAX_ITEMS_PER_COLLECTION} artworks.`,
      },
    },
    likedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

userCollectionSchema.index({ owner: 1, updatedAt: -1 });
userCollectionSchema.index({ owner: 1, visibility: 1, updatedAt: -1 });

export function collectionCoverUrl(collection) {
  const stamp = collection?.coverImage?.updatedAt;
  if (stamp && collection?._id) {
    const ms = stamp instanceof Date ? stamp.getTime() : new Date(stamp).getTime();
    if (!Number.isNaN(ms)) return `/api/collections/${collection._id}/cover?v=${ms}`;
  }
  if (collection?.coverMetObjectId) {
    return `/api/collection/image/${collection.coverMetObjectId}?size=small`;
  }
  const first = collection?.items?.[0]?.metObjectId;
  return first ? `/api/collection/image/${first}?size=small` : null;
}

export const UserCollection = mongoose.model('UserCollection', userCollectionSchema);
