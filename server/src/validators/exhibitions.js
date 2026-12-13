// Zod schemas for exhibitions and reactions.
// Items: max 12, no slot used twice, no artwork used twice, and each item points to exactly one artwork.
import { z } from 'zod';
import { REACTION_TYPES } from '../models/Reaction.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

const itemSchema = z
  .object({
    source: z.enum(['met', 'user']),
    metObjectId: z.number().int().positive().optional(),
    userArtworkId: objectId.optional(),
    slot: z.number().int().min(0).max(11),
    wallText: z.string().trim().max(500).optional().default(''),
  })
  .superRefine((item, ctx) => {
    // Each item must point to exactly one artwork
    if (item.source === 'met' && (!item.metObjectId || item.userArtworkId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'A met item needs metObjectId only',
      });
    }
    if (item.source === 'user' && (!item.userArtworkId || item.metObjectId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'A user item needs userArtworkId only',
      });
    }
  });

const itemsSchema = z
  .array(itemSchema)
  .max(12, 'An exhibition can have at most 12 items')
  .superRefine((items, ctx) => {
    const slots = new Set();
    const works = new Set();
    for (const item of items) {
      if (slots.has(item.slot)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Slot ${item.slot} is used twice` });
      }
      slots.add(item.slot);
      const key = item.source === 'met' ? `met:${item.metObjectId}` : `user:${item.userArtworkId}`;
      if (works.has(key)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Artwork ${key} is used twice` });
      }
      works.add(key);
    }
  });

const baseFields = {
  title: z.string().trim().min(3).max(80),
  description: z.string().trim().max(1000),
  roomTheme: z.enum(['white', 'dark', 'warm']),
  items: itemsSchema,
};

// Create: an exhibition always starts as a draft
export const createExhibitionSchema = z.object({
  title: baseFields.title,
  description: baseFields.description.optional().default(''),
  roomTheme: baseFields.roomTheme.optional().default('white'),
  items: baseFields.items.optional().default([]),
});

// Update: every field is optional (partial update)
export const updateExhibitionSchema = z
  .object({
    title: baseFields.title.optional(),
    description: baseFields.description.optional(),
    roomTheme: baseFields.roomTheme.optional(),
    items: baseFields.items.optional(),
    coverMetObjectId: z.number().int().positive().nullable().optional(),
    status: z.enum(['draft', 'published']).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, { message: 'Nothing to update' });

export const listExhibitionsQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  sort: z.enum(['newest', 'popular']).default('newest'),
  featured: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const reactionBodySchema = z.object({
  type: z.enum(REACTION_TYPES),
  visitorId: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{8,64}$/, 'Invalid visitorId')
    .optional(),
});
