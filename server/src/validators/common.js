// Small zod pieces shared by several validators (paging). Messages are written out, so people never
// see zod's default wording, and the forms used work the same in zod 3 and zod 4.
import { z } from 'zod';

export const pageField = z.coerce
  .number({ message: 'Page must be a number.' })
  .int('Page must be a whole number.')
  .min(1, 'Page must be 1 or more.')
  .default(1);

export function limitField(max, defaultValue) {
  return z.coerce
    .number({ message: 'Limit must be a number.' })
    .int('Limit must be a whole number.')
    .min(1, 'Limit must be 1 or more.')
    .max(max, `Limit must be at most ${max}.`)
    .default(defaultValue);
}

export function objectIdField(message = 'Invalid id.') {
  return z.string({ message }).regex(/^[a-f\d]{24}$/i, message);
}
