// Zod schemas for the admin routes.
import { z } from 'zod';

export const roleSchema = z.object({
  role: z.enum(['user', 'admin']),
});

export const idParamsSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id'),
});

export const featuredSchema = z.object({
  featured: z.boolean(),
});

export const usersQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
