// Exhibition model. An exhibition has up to 12 artworks on the walls (slots 0-11).
// Each item points to a Met artwork (metObjectId) or to a user's photo artwork (userArtworkId).
import mongoose from 'mongoose';

export const MAX_ITEMS = 12;
export const MIN_ITEMS_TO_PUBLISH = 3;
export const VISIBILITY_MODES = ['public', 'private', 'unlisted'];
// Treats legacy documents created before the visibility field existed as public.
export const PUBLIC_VISIBILITY_FILTER = { visibility: { $nin: ['private', 'unlisted'] } };

const itemSchema = new mongoose.Schema(
  {
    source: { type: String, enum: ['met', 'user'], required: true },
    metObjectId: { type: Number },
    userArtworkId: { type: mongoose.Schema.Types.ObjectId, ref: 'UserArtwork' },
    slot: { type: Number, required: true, min: 0, max: MAX_ITEMS - 1 },
    wallText: { type: String, maxlength: 500, default: '' },
  },
  { _id: false }
);

const exhibitionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 80 },
    description: { type: String, maxlength: 1000, default: '' },
    roomTheme: { type: String, enum: ['white', 'dark', 'warm'], default: 'white' },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
    visibility: { type: String, enum: VISIBILITY_MODES, default: 'public', index: true },
    inviteToken: { type: String, default: null, select: false },
    invitedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    items: {
      type: [itemSchema],
      default: [],
      validate: {
        validator: (items) => items.length <= MAX_ITEMS,
        message: `An exhibition can have at most ${MAX_ITEMS} items`,
      },
    },
    coverMetObjectId: { type: Number, default: null },
    likesCount: { type: Number, default: 0, min: 0 },
    viewsCount: { type: Number, default: 0, min: 0 },
    featured: { type: Boolean, default: false },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

exhibitionSchema.index({ title: 'text', description: 'text' });

// The key we use for an item in reactions: 'met:<id>' or 'user:<id>'
export function itemKeyOf(item) {
  return item.source === 'met' ? `met:${item.metObjectId}` : `user:${item.userArtworkId}`;
}

export const Exhibition = mongoose.model('Exhibition', exhibitionSchema);
