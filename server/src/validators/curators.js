// Zod schemas for the public curator page (/api/curators/:username).
import { z } from 'zod';

export const curatorParamsSchema = z.object({
  username: z.string().trim().min(1, 'Username is required').max(30, 'No such curator'),
});

export const curatorQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});
