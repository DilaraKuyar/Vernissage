// Zod schemas for exhibitions and reactions.
// Items: max 12, no slot used twice, no artwork used twice, and each item points to exactly one artwork.
// Every rule has its own message, so people never see zod's default wording. Only forms that work the
// same in zod 3 and zod 4 are used: a message string per check, and { message } for wrong types and
// enum values.
import { z } from 'zod';
import { VISIBILITY_MODES } from '../models/Exhibition.js';
import { REACTION_TYPES } from '../models/Reaction.js';

import { limitField, pageField } from './common.js';

const objectId = z.string({ message: 'Invalid id.' }).regex(/^[a-f\d]{24}$/i, 'Invalid id.');

const itemSchema = z
  .object({
    source: z.enum(['met', 'user'], {
      message: 'An artwork must come from the Met or your photos.',
    }),
    metObjectId: z
      .number({ message: 'Invalid Met artwork id.' })
      .int('Invalid Met artwork id.')
      .positive('Invalid Met artwork id.')
      .optional(),
    userArtworkId: objectId.optional(),
    slot: z
      .number({ message: 'Each artwork needs a place on the wall.' })
      .int('Each artwork needs a place on the wall.')
      .min(0, 'Places go from 1 to 12.')
      .max(11, 'Places go from 1 to 12.'),
    wallText: z
      .string({ message: 'Wall text must be text.' })
      .trim()
      .max(500, 'Wall text must be at most 500 characters.')
      .optional()
      .default(''),
  })
  .superRefine((item, ctx) => {
    // Each item must point to exactly one artwork
    if (item.source === 'met' && (!item.metObjectId || item.userArtworkId)) {
      ctx.addIssue({
        code: 'custom',
        message: 'A Met artwork needs a Met artwork id only.',
      });
    }
    if (item.source === 'user' && (!item.userArtworkId || item.metObjectId)) {
      ctx.addIssue({
        code: 'custom',
        message: 'One of your photos needs a photo id only.',
      });
    }
  });

const itemsSchema = z
  .array(itemSchema, { message: 'The artworks must be a list.' })
  .max(12, 'An exhibition can have at most 12 artworks.')
  .superRefine((items, ctx) => {
    const slots = new Set();
    const works = new Set();
    for (const item of items) {
      if (slots.has(item.slot)) {
        ctx.addIssue({ code: 'custom', message: `Place ${item.slot + 1} is used twice.` });
      }
      slots.add(item.slot);
      const key = item.source === 'met' ? `met:${item.metObjectId}` : `user:${item.userArtworkId}`;
      if (works.has(key)) {
        ctx.addIssue({ code: 'custom', message: 'The same artwork is used twice.' });
      }
      works.add(key);
    }
  });

const baseFields = {
  title: z
    .string({ message: 'Title is required.' })
    .trim()
    .min(3, 'Title must be at least 3 characters.')
    .max(80, 'Title must be at most 80 characters.'),
  description: z
    .string({ message: "The curator's text must be text." })
    .trim()
    .max(1000, "The curator's text must be at most 1000 characters."),
  roomTheme: z.enum(['white', 'dark', 'warm'], {
    message: 'Room theme must be white, dark or warm.',
  }),
  visibility: z.enum(VISIBILITY_MODES, {
    message: 'Visibility must be public, private or unlisted.',
  }),
  items: itemsSchema,
};

// Create: an exhibition always starts as a draft
export const createExhibitionSchema = z.object({
  title: baseFields.title,
  description: baseFields.description.optional().default(''),
  roomTheme: baseFields.roomTheme.optional().default('white'),
  visibility: baseFields.visibility.optional().default('public'),
  items: baseFields.items.optional().default([]),
});

// Update: every field is optional (partial update)
export const updateExhibitionSchema = z
  .object({
    title: baseFields.title.optional(),
    description: baseFields.description.optional(),
    roomTheme: baseFields.roomTheme.optional(),
    visibility: baseFields.visibility.optional(),
    items: baseFields.items.optional(),
    coverMetObjectId: z
      .number({ message: 'Invalid cover artwork.' })
      .int('Invalid cover artwork.')
      .positive('Invalid cover artwork.')
      .nullable()
      .optional(),
    status: z
      .enum(['draft', 'published'], { message: 'Status must be draft or published.' })
      .optional(),
  })
  .refine((body) => Object.keys(body).length > 0, { message: 'Nothing to update.' });

export const inviteUserSchema = z.object({
  identifier: z
    .string({ message: 'Enter a username or email.' })
    .trim()
    .min(2, 'Enter a username or email.')
    .max(120, 'Username or email is too long.'),
});

export const listExhibitionsQuerySchema = z.object({
  q: z.string().trim().max(100, 'Search text must be at most 100 characters.').optional(),
  sort: z
    .enum(['newest', 'popular'], { message: 'Sort must be newest or popular.' })
    .default('newest'),
  featured: z
    .enum(['true', 'false'], { message: 'Featured must be true or false.' })
    .transform((v) => v === 'true')
    .optional(),
  page: pageField,
  limit: limitField(50, 12),
});

export const reactionBodySchema = z.object({
  type: z.enum(REACTION_TYPES, {
    message: `Reaction must be one of: ${REACTION_TYPES.join(', ')}.`,
  }),
  visitorId: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{8,64}$/, 'Invalid visitor id.')
    .optional(),
});
