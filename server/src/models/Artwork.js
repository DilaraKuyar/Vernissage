// Artwork model: our cache of Met artworks, so we don't ask the Met API again and again.
// Public domain artworks with an image are saved with their details (usable: true). For ids we can't use
// (not public domain, no image, or not found at the Met) we only save usable: false, so the same search
// doesn't ask the Met about them again; they never reach the API's answers.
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
    imageSmall: {
      type: String,
      default: '',
      required() {
        return this.usable !== false;
      },
    },
    imageLarge: { type: String, default: '' },
    objectURL: { type: String, default: '' },
    isPublicDomain: { type: Boolean, required: true },
    fetchedAt: { type: Date, default: Date.now },
    usable: { type: Boolean, default: true },
  },
  { timestamps: true }
);

artworkSchema.set('toJSON', {
  transform(doc, ret) {
    delete ret.__v;
    delete ret.usable;
    // The frontend always loads images through our own proxy (CORS-safe for canvas and WebGL)
    ret.source = 'met';
    ret.itemKey = `met:${ret.metObjectId}`;
    ret.imageUrl = `/api/collection/image/${ret.metObjectId}?size=small`;
    ret.imageUrlLarge = `/api/collection/image/${ret.metObjectId}?size=large`;
    return ret;
  },
});

export const Artwork = mongoose.model('Artwork', artworkSchema);
