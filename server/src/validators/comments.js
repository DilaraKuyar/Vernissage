// Zod schemas for comments (text 1-500 characters) and the comment list query.
import { z } from 'zod';
import { limitField, pageField } from './common.js';

export const commentBodySchema = z.object({
  text: z
    .string({ message: 'Write a comment first.' })
    .trim()
    .min(1, 'Write a comment first.')
    .max(500, 'A comment can have at most 500 characters.'),
});

export const commentListQuerySchema = z.object({
  page: pageField,
  limit: limitField(50, 20),
});
