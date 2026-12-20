// Zod schemas for Editorial Publishing Studio (/api/publications).
import { z } from 'zod';
import {
  PAGE_LAYOUTS,
  PAGE_TYPES,
  PRINT_COLOR_PROFILES,
  PRINT_PAGE_SIZES,
  PUBLICATION_TEMPLATES,
} from '../models/Publication.js';
import { objectIdField } from './common.js';

const hexOrEmpty = z
  .string()
  .trim()
  .regex(/^$|^#[0-9a-fA-F]{6}$/, 'Color must be a 6-digit hex code.');

const artworkMetaSchema = z
  .object({
    itemKey: z.string().max(120).optional().default(''),
    title: z.string().max(240).optional().default(''),
    artist: z.string().max(200).optional().default(''),
    date: z.string().max(120).optional().default(''),
    medium: z.string().max(300).optional().default(''),
    culture: z.string().max(160).optional().default(''),
    department: z.string().max(160).optional().default(''),
    wallText: z.string().max(600).optional().default(''),
  })
  .nullable()
  .optional();

const pageSchema = z.object({
  id: z.string().trim().min(1).max(80),
  type: z.enum(PAGE_TYPES),
  layout: z.enum(PAGE_LAYOUTS).optional().default('asymmetric-left'),
  kicker: z.string().max(120).optional().default(''),
  heading: z.string().max(200).optional().default(''),
  subheading: z.string().max(260).optional().default(''),
  body: z.string().max(6000).optional().default(''),
  quote: z.string().max(1000).optional().default(''),
  quoteAuthor: z.string().max(120).optional().default(''),
  imageUrl: z.string().max(500).optional().default(''),
  imageUrlLarge: z.string().max(500).optional().default(''),
  secondaryImageUrl: z.string().max(500).optional().default(''),
  secondaryImageUrlLarge: z.string().max(500).optional().default(''),
  artworkMeta: artworkMetaSchema,
  secondaryArtworkMeta: artworkMetaSchema,
  styleOverrides: z
    .object({
      background: hexOrEmpty.optional().default(''),
      textColor: hexOrEmpty.optional().default(''),
      accentColor: hexOrEmpty.optional().default(''),
      headingFont: z.string().max(40).optional().default(''),
      bodyFont: z.string().max(40).optional().default(''),
      textAlign: z.enum(['', 'left', 'center', 'right']).optional().default(''),
    })
    .optional()
    .default({}),
});

export const createPublicationSchema = z.object({
  exhibitionId: objectIdField('Invalid exhibition id.'),
  template: z.enum(PUBLICATION_TEMPLATES).optional().default('luxury-editorial'),
  title: z.string().trim().min(2).max(120).optional(),
  subtitle: z.string().trim().max(200).optional(),
  issueNumber: z.string().trim().max(40).optional(),
});

export const updatePublicationSchema = z
  .object({
    title: z
      .string({ message: 'Title must be text.' })
      .trim()
      .min(2, 'Title must be at least 2 characters.')
      .max(120, 'Title must be at most 120 characters.')
      .optional(),
    subtitle: z.string().trim().max(200).optional(),
    issueNumber: z.string().trim().max(40).optional(),
    publicationDate: z.string().trim().max(60).optional(),
    editorName: z.string().trim().max(80).optional(),
    editorNote: z.string().trim().max(2000).optional(),
    coverImageUrl: z.string().max(500).optional(),
    coverImageUrlLarge: z.string().max(500).optional(),
    coverItemKey: z.string().max(120).optional(),
    template: z.enum(PUBLICATION_TEMPLATES).optional(),
    typography: z
      .object({
        headingFont: z.enum(['playfair', 'cormorant', 'didot', 'inter']).optional(),
        bodyFont: z.enum(['inter', 'georgia', 'garamond']).optional(),
        scale: z.enum(['compact', 'classic', 'generous']).optional(),
      })
      .optional(),
    palette: z
      .object({
        paper: hexOrEmpty.optional(),
        ink: hexOrEmpty.optional(),
        accent: hexOrEmpty.optional(),
        muted: hexOrEmpty.optional(),
      })
      .optional(),
    printSpec: z
      .object({
        pageSize: z.enum(PRINT_PAGE_SIZES).optional(),
        bleedMm: z.union([z.literal(0), z.literal(3), z.literal(5)]).optional(),
        marginMm: z.number().int().min(8).max(32).optional(),
        colorProfile: z.enum(PRINT_COLOR_PROFILES).optional(),
        cropMarks: z.boolean().optional(),
        highResImages: z.boolean().optional(),
      })
      .optional(),
    includedItemKeys: z.array(z.string().max(120)).max(24).optional(),
    pages: z.array(pageSchema).max(60, 'A publication can have at most 60 pages.').optional(),
    status: z.enum(['draft', 'published']).optional(),
    visibility: z.enum(['public', 'private']).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, { message: 'Nothing to update.' });

export const assistPublicationSchema = z.object({
  mode: z.enum(['foreword', 'artwork_essay', 'curatorial_review'], {
    message: 'Assist mode must be foreword, artwork_essay, or curatorial_review.',
  }),
  itemKey: z.string().trim().max(120).optional(),
  tone: z.enum(['scholarly', 'editorial', 'minimal']).optional().default('editorial'),
});
