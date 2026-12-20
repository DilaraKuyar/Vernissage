// Zod schemas for personal artwork collections (/api/collections).
import { z } from 'zod';
import { objectIdField } from './common.js';

const nameField = z
  .string({ message: 'Collection name is required.' })
  .trim()
  .min(2, 'Collection name must be at least 2 characters.')
  .max(80, 'Collection name must be at most 80 characters.');

const descriptionField = z
  .string({ message: 'Description must be text.' })
  .trim()
  .max(500, 'Description must be at most 500 characters.');

const visibilityField = z.enum(['public', 'private'], {
  message: 'Visibility must be public or private.',
});

export const createCollectionSchema = z.object({
  name: nameField,
  description: descriptionField.optional().default(''),
  visibility: visibilityField.optional().default('private'),
});

export const updateCollectionSchema = z
  .object({
    name: nameField.optional(),
    description: descriptionField.optional(),
    visibility: visibilityField.optional(),
    coverMetObjectId: z
      .number({ message: 'Invalid cover artwork.' })
      .int('Invalid cover artwork.')
      .positive('Invalid cover artwork.')
      .nullable()
      .optional(),
  })
  .refine((body) => Object.keys(body).length > 0, { message: 'Nothing to update.' });

export const addCollectionItemSchema = z.object({
  metObjectId: z.coerce
    .number({ message: 'Valid Met artwork id is required.' })
    .int('Valid Met artwork id is required.')
    .positive('Valid Met artwork id is required.'),
  title: z.string().trim().max(200).optional(),
  artist: z.string().trim().max(200).optional(),
  date: z.string().trim().max(100).optional(),
  department: z.string().trim().max(120).optional(),
  note: z.string().trim().max(300, 'Note must be at most 300 characters.').optional().default(''),
});

export const updateCollectionItemSchema = z.object({
  note: z.string({ message: 'Note must be text.' }).trim().max(300, 'Note must be at most 300 characters.'),
});

export const moveCollectionItemSchema = z.object({
  targetCollectionId: objectIdField('Invalid target collection id.'),
});
