// Zod schemas for the collection routes (search, image size, object id).
// Every rule has its own message (the same in zod 3 and zod 4).
import { z } from 'zod';
import { limitField } from './common.js';

export const searchQuerySchema = z.object({
  q: z
    .string({ message: 'Search text is required.' })
    .trim()
    .min(1, 'Search text is required.')
    .max(100, 'Search text must be at most 100 characters.'),
  departmentId: z.coerce
    .number({ message: 'Invalid department.' })
    .int('Invalid department.')
    .positive('Invalid department.')
    .optional(),
  // Only the Met's highlights (its selection of important works)
  isHighlight: z
    .enum(['true', 'false'], { message: 'Highlights must be true or false.' })
    .transform((v) => v === 'true')
    .optional(),
  page: z.coerce
    .number({ message: 'Page must be a number.' })
    .int('Page must be a whole number.')
    .min(1, 'Page must be 1 or more.')
    .max(500, 'Page must be at most 500.')
    .default(1),
  limit: limitField(40, 20),
});

export const imageQuerySchema = z.object({
  size: z.enum(['small', 'large'], { message: 'Size must be small or large.' }).default('small'),
});

export const metObjectIdParamSchema = z.object({
  metObjectId: z.coerce
    .number({ message: 'Invalid Met artwork id.' })
    .int('Invalid Met artwork id.')
    .positive('Invalid Met artwork id.'),
});
