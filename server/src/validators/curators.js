// Zod schemas for the public curator page (/api/curators/:username).
import { z } from 'zod';
import { limitField, pageField } from './common.js';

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
