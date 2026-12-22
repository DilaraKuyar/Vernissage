// Publication model: an editorial art magazine / exhibition catalogue created from a user's exhibition.
// Stores full issue metadata, template & typography settings, print specifications, included/ordered
// artworks, and editable dynamic pages without ever modifying the source exhibition.
import mongoose from 'mongoose';

export const PUBLICATION_TEMPLATES = [
  'luxury-editorial',
  'museum-catalogue',
  'contemporary-journal',
  'avant-garde',
];

export const PAGE_TYPES = [
  'cover',
  'toc',
  'foreword',
  'plate-full',
  'plate-editorial',
  'diptych',
  'quote',
  'voices',
  'colophon',
];

export const PAGE_LAYOUTS = [
  'monograph-spread',
  'asymmetric-left',
  'asymmetric-right',
  'full-bleed',
  'centered-plate',
  'split-50',
  'editorial-columns',
  'avant-collage',
];

export const PRINT_PAGE_SIZES = ['A4', 'Letter', 'ArtBook', 'Square'];
export const PRINT_COLOR_PROFILES = ['CMYK-FOGRA39', 'CMYK-SWOP', 'sRGB-Digital'];

const artworkMetaSchema = new mongoose.Schema(
  {
    itemKey: { type: String, default: '' },
    title: { type: String, default: '' },
    artist: { type: String, default: '' },
    date: { type: String, default: '' },
    medium: { type: String, default: '' },
    culture: { type: String, default: '' },
    department: { type: String, default: '' },
    wallText: { type: String, default: '' },
  },
  { _id: false }
);

const pageStyleOverrideSchema = new mongoose.Schema(
  {
    background: { type: String, default: '' },
    textColor: { type: String, default: '' },
    accentColor: { type: String, default: '' },
    headingFont: { type: String, default: '' },
    bodyFont: { type: String, default: '' },
    textAlign: { type: String, enum: ['', 'left', 'center', 'right'], default: '' },
  },
  { _id: false }
);

const pageSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    type: { type: String, enum: PAGE_TYPES, required: true },
    layout: { type: String, enum: PAGE_LAYOUTS, default: 'asymmetric-left' },
    kicker: { type: String, maxlength: 120, default: '' },
    heading: { type: String, maxlength: 200, default: '' },
    subheading: { type: String, maxlength: 260, default: '' },
    body: { type: String, maxlength: 6000, default: '' },
    quote: { type: String, maxlength: 1000, default: '' },
    quoteAuthor: { type: String, maxlength: 120, default: '' },
    imageUrl: { type: String, default: '' },
    imageUrlLarge: { type: String, default: '' },
    secondaryImageUrl: { type: String, default: '' },
    secondaryImageUrlLarge: { type: String, default: '' },
    artworkMeta: { type: artworkMetaSchema, default: null },
    secondaryArtworkMeta: { type: artworkMetaSchema, default: null },
    styleOverrides: { type: pageStyleOverrideSchema, default: () => ({}) },
  },
  { _id: false }
);

const publicationSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    exhibition: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exhibition',
      required: true,
      index: true,
    },
    status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
    visibility: { type: String, enum: ['public', 'private'], default: 'private', index: true },

    title: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    subtitle: { type: String, trim: true, maxlength: 200, default: '' },
    issueNumber: { type: String, trim: true, maxlength: 40, default: 'Issue No. 01' },
    publicationDate: { type: String, trim: true, maxlength: 60, default: '' },
    editorName: { type: String, trim: true, maxlength: 80, default: '' },
    editorNote: { type: String, trim: true, maxlength: 2000, default: '' },
    coverImageUrl: { type: String, default: '' },
    coverImageUrlLarge: { type: String, default: '' },
    coverItemKey: { type: String, default: '' },

    template: {
      type: String,
      enum: PUBLICATION_TEMPLATES,
      default: 'luxury-editorial',
    },
    typography: {
      headingFont: {
        type: String,
        enum: ['playfair', 'cormorant', 'didot', 'inter'],
        default: 'playfair',
      },
      bodyFont: {
        type: String,
        enum: ['inter', 'georgia', 'garamond'],
        default: 'inter',
      },
      scale: { type: String, enum: ['compact', 'classic', 'generous'], default: 'classic' },
    },
    palette: {
      paper: { type: String, default: '#f7f9fc' },
      ink: { type: String, default: '#0f172a' },
      accent: { type: String, default: '#25538a' },
      muted: { type: String, default: '#52647a' },
    },
    printSpec: {
      pageSize: { type: String, enum: PRINT_PAGE_SIZES, default: 'A4' },
      bleedMm: { type: Number, enum: [0, 3, 5], default: 3 },
      marginMm: { type: Number, min: 8, max: 32, default: 18 },
      colorProfile: { type: String, enum: PRINT_COLOR_PROFILES, default: 'CMYK-FOGRA39' },
      cropMarks: { type: Boolean, default: true },
      highResImages: { type: Boolean, default: true },
    },

    includedItemKeys: { type: [String], default: [] },
    pages: {
      type: [pageSchema],
      default: [],
      validate: {
        validator: (pages) => pages.length <= 60,
        message: 'A publication can have at most 60 pages.',
      },
    },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

publicationSchema.index({ owner: 1, updatedAt: -1 });
publicationSchema.index({ owner: 1, status: 1, visibility: 1, publishedAt: -1 });

export const Publication = mongoose.model('Publication', publicationSchema);
