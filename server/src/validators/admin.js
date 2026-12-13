// Zod schemas for the admin routes. Every rule has its own message (the same in zod 3 and zod 4).
import { z } from 'zod';
import { limitField, pageField } from './common.js';

export const roleSchema = z.object({
  role: z.enum(['user', 'admin'], { message: 'Role must be user or admin.' }),
});

export const idParamsSchema = z.object({
  id: z.string({ message: 'Invalid id.' }).regex(/^[a-f\d]{24}$/i, 'Invalid id.'),
});

export const featuredSchema = z.object({
  featured: z.boolean({ message: 'Featured must be true or false.' }),
});

export const usersQuerySchema = z.object({
  q: z.string().trim().max(100, 'Search text must be at most 100 characters.').optional(),
  page: pageField,
  limit: limitField(100, 20),
});
