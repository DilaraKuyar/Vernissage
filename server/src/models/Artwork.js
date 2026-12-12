// Artwork model: our cache of Met artworks, so we don't ask the Met API again and again.
// We only save public domain artworks that have an image.
import mongoose from 'mongoose';

const artworkSchema = new mongoose.Schema(
  {
    metObjectId: { type: Number, required: true, unique: true, index: true },
    title: { type: String, default: 'Untitled' },
    artist: { type: String, default: '' },
    date: { type: String, default: '' },
    medium: { type: String, default: '' },
    department: { type: String, default: '' },
    departmentId: { type: Number, default: null },
    culture: { type: String, default: '' },
    imageSmall: { type: String, required: true },
    imageLarge: { type: String, default: '' },
    objectURL: { type: String, default: '' },
    isPublicDomain: { type: Boolean, required: true },
    fetchedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

artworkSchema.set('toJSON', {
  transform(doc, ret) {
    delete ret.__v;
    // The frontend always loads images through our own proxy (CORS-safe for canvas and WebGL)
    ret.source = 'met';
    ret.itemKey = `met:${ret.metObjectId}`;
    ret.imageUrl = `/api/collection/image/${ret.metObjectId}?size=small`;
    ret.imageUrlLarge = `/api/collection/image/${ret.metObjectId}?size=large`;
    return ret;
  },
});

export const Artwork = mongoose.model('Artwork', artworkSchema);
