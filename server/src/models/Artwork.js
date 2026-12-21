// Artwork model: our cache of Met artworks, so we don't ask the Met API again and again.
// Public domain artworks with an image are saved with their details (usable: true). For ids we can't use
// (not public domain, no image, or not found at the Met) we only save usable: false, so the same search
// doesn't ask the Met about them again; they never reach the API's answers.
// Text fields are plain text: new artworks are cleaned before saving, and the getters below clean the ones saved
// before that (the Met puts HTML such as <i> in some titles).
import mongoose from 'mongoose';
import { stripHtml } from '../utils/text.js';

const TEXT_FIELDS = [
  'title',
  'artist',
  'artistBio',
  'date',
  'period',
  'medium',
  'dimensions',
  'department',
  'culture',
  'creditLine',
];

const artworkSchema = new mongoose.Schema(
  {
    metObjectId: { type: Number, required: true, unique: true, index: true },
    title: { type: String, default: 'Untitled', get: stripHtml },
    artist: { type: String, default: '', get: stripHtml },
    artistBio: { type: String, default: '', get: stripHtml },
    date: { type: String, default: '', get: stripHtml },
    period: { type: String, default: '', get: stripHtml },
    medium: { type: String, default: '', get: stripHtml },
    dimensions: { type: String, default: '', get: stripHtml },
    department: { type: String, default: '', get: stripHtml },
    departmentId: { type: Number, default: null },
    culture: { type: String, default: '', get: stripHtml },
    creditLine: { type: String, default: '', get: stripHtml },
    tags: { type: [String], default: [] },
    artistWikidataUrl: { type: String, default: '' },
    objectWikidataUrl: { type: String, default: '' },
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
    enrichedAt: { type: Date, default: null },
    usable: { type: Boolean, default: true },
  },
  { timestamps: true }
);

artworkSchema.set('toJSON', {
  transform(doc, ret) {
    delete ret.__v;
    delete ret.usable;
    for (const field of TEXT_FIELDS) ret[field] = doc[field]; // through the getters: plain text
    // The frontend always loads images through our own proxy (CORS-safe for canvas and WebGL)
    ret.source = 'met';
    ret.itemKey = `met:${ret.metObjectId}`;
    ret.imageUrl = `/api/collection/image/${ret.metObjectId}?size=small`;
    ret.imageUrlLarge = `/api/collection/image/${ret.metObjectId}?size=large`;
    return ret;
  },
});

export const Artwork = mongoose.model('Artwork', artworkSchema);
