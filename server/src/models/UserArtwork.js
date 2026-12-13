// UserArtwork model: a painting a user made from their photo in PhotoStudio.
// The JPEG is saved in the database as a Buffer (max 1 MB, max 20 per user).
import mongoose from 'mongoose';

export const MAX_USER_ARTWORKS = 20;
export const MAX_IMAGE_BYTES = 1024 * 1024; // 1 MB

const userArtworkSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    image: { type: Buffer, required: true, select: false },
    contentType: { type: String, enum: ['image/jpeg'], default: 'image/jpeg' },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    styleMetObjectId: { type: Number, default: null },
  },
  { timestamps: true }
);

userArtworkSchema.set('toJSON', {
  transform(doc, ret) {
    delete ret.image;
    delete ret.__v;
    ret.id = ret._id;
    ret.imageUrl = `/api/user-artworks/${ret._id}/image`;
    return ret;
  },
});

export const UserArtwork = mongoose.model('UserArtwork', userArtworkSchema);
