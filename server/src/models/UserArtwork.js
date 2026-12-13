// UserArtwork model: a painting a user made from their photo in PhotoStudio.
// The JPEG is saved in the database as a Buffer (max 1 MB, max 20 per user).
// Since re-editing exists, the photo it was made from (scaled to 1024 px, JPEG, max 1 MB) and the studio
// settings are saved too, so the owner can open it in PhotoStudio again. The original is never sent by a
// public endpoint: it has select: false and only GET /api/user-artworks/:id/original returns it, to the owner.
import mongoose from 'mongoose';

export const MAX_USER_ARTWORKS = 20;
export const MAX_IMAGE_BYTES = 1024 * 1024; // 1 MB
export const MAX_ORIGINAL_SIDE = 1024; // PhotoStudio paints at 1024 px on the long side

const settingsSchema = new mongoose.Schema(
  {
    brushSize: { type: Number, min: 2, max: 6 },
    colorStrength: { type: Number, min: 0, max: 1 },
    grain: { type: Number, min: 0, max: 1 },
  },
  { _id: false }
);

const userArtworkSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    image: { type: Buffer, required: true, select: false },
    contentType: { type: String, enum: ['image/jpeg'], default: 'image/jpeg' },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    styleMetObjectId: { type: Number, default: null },
    original: { type: Buffer, select: false },
    hasOriginal: { type: Boolean, default: false },
    settings: { type: settingsSchema, default: null },
  },
  { timestamps: true }
);

// The image address changes whenever the artwork changes, so browsers and the 3D room's texture cache
// load the new picture instead of an old copy
export function userArtworkImageUrl(artwork) {
  const version = artwork.updatedAt ? new Date(artwork.updatedAt).getTime() : 0;
  return `/api/user-artworks/${artwork._id}/image?v=${version}`;
}

userArtworkSchema.set('toJSON', {
  transform(doc, ret) {
    delete ret.image;
    delete ret.original;
    delete ret.__v;
    ret.id = ret._id;
    ret.imageUrl = userArtworkImageUrl(ret);
    return ret;
  },
});

export const UserArtwork = mongoose.model('UserArtwork', userArtworkSchema);
