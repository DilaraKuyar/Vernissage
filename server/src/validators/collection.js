// Zod schemas for the collection routes (search, image size, object id).
import { z } from 'zod';

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1, 'Search text is required').max(100),
  departmentId: z.coerce.number().int().positive().optional(),
  // Only the Met's highlights (its selection of important works)
  isHighlight: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
  limit: z.coerce.number().int().min(1).max(40).default(20),
});

export const imageQuerySchema = z.object({
  size: z.enum(['small', 'large']).default('small'),
});

export const metObjectIdParamSchema = z.object({
  metObjectId: z.coerce.number().int().positive('Invalid metObjectId'),
});
