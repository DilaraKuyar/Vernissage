// Zod schemas for creating and editing a user artwork. The files themselves are checked by multer and the
// controller. Form fields come as text, so numbers are converted with coerce.
// Every rule has its own message (the same in zod 3 and zod 4).
import { z } from 'zod';

function numberBetween(label, min, max, { int = false } = {}) {
  const message = `${label} must be between ${min} and ${max}.`;
  let field = z.coerce.number({ message });
  if (int) field = field.int(message);
  return field.min(min, message).max(max, message);
}

function positiveInt(message) {
  return z.coerce.number({ message }).int(message).positive(message);
}

const settingsFields = {
  brushSize: numberBetween('Brush size', 2, 6, { int: true }).optional(),
  colorStrength: numberBetween('Color transfer', 0, 1).optional(),
  grain: numberBetween('Canvas texture', 0, 1).optional(),
};

const titleField = z
  .string({ message: 'Give your painting a title.' })
  .trim()
  .min(1, 'Give your painting a title.')
  .max(80, 'Title must be at most 80 characters.');

const styleField = positiveInt('Choose a style painting.');

export const uploadUserArtworkSchema = z.object({
  title: titleField,
  styleMetObjectId: styleField,
  width: positiveInt('Width must be a whole number above 0.').optional(),
  height: positiveInt('Height must be a whole number above 0.').optional(),
  ...settingsFields,
});

// PATCH: every field is optional (the image comes as a file)
export const updateUserArtworkSchema = z.object({
  title: titleField.optional(),
  styleMetObjectId: styleField.optional(),
  ...settingsFields,
});
