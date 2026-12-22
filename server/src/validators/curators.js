// Zod schemas for curator search and public curator pages (/api/curators).
import { z } from 'zod';
import { limitField, pageField } from './common.js';

export const searchCuratorsQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(60, 'Search query is too long')
    .optional()
    .default(''),
  limit: limitField(20, 8),
});

export const curatorParamsSchema = z.object({
  username: z
    .string({ message: 'Username is required' })
    .trim()
    .min(1, 'Username is required')
    .max(30, 'No such curator'),
});

export const curatorQuerySchema = z.object({
  page: pageField,
  limit: limitField(50, 12),
});
