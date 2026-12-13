// Zod schemas for creating and editing a user artwork. The files themselves are checked by multer and the
// controller. Form fields come as text, so numbers are converted with coerce.
import { z } from 'zod';

const settingsFields = {
  brushSize: z.coerce.number().int().min(2).max(6).optional(),
  colorStrength: z.coerce.number().min(0).max(1).optional(),
  grain: z.coerce.number().min(0).max(1).optional(),
};

export const uploadUserArtworkSchema = z.object({
  title: z.string().trim().min(1).max(80),
  styleMetObjectId: z.coerce.number().int().positive(),
  width: z.coerce.number().int().positive().optional(),
  height: z.coerce.number().int().positive().optional(),
  ...settingsFields,
});

// PATCH: every field is optional (the image comes as a file)
export const updateUserArtworkSchema = z.object({
  title: z.string().trim().min(1).max(80).optional(),
  styleMetObjectId: z.coerce.number().int().positive().optional(),
  ...settingsFields,
});
