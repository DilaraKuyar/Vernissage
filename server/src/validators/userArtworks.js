// Zod schema for uploading a user artwork. The file itself is checked by multer.
// Form fields come as text, so numbers are converted with coerce.
import { z } from 'zod';

export const uploadUserArtworkSchema = z.object({
  title: z.string().trim().min(1).max(80),
  styleMetObjectId: z.coerce.number().int().positive(),
  width: z.coerce.number().int().positive().optional(),
  height: z.coerce.number().int().positive().optional(),
});
