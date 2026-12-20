// Zod schemas for the logged-in user's own account (/api/users/me).
import { z } from 'zod';
import { newPasswordField, usernameField } from './auth.js';

export const updateMeSchema = z
  .object({
    username: usernameField.optional(),
    bio: z
      .string({ message: 'Bio must be text' })
      .trim()
      .max(200, 'Bio must be at most 200 characters')
      .optional(),
  })
  .refine((body) => body.username !== undefined || body.bio !== undefined, {
    message: 'Nothing to update',
  });

export const changePasswordSchema = z.object({
  currentPassword: z
    .string({ message: 'Current password is required' })
    .min(1, 'Current password is required'),
  newPassword: newPasswordField,
});

export const deleteMeSchema = z.object({
  password: z.string({ message: 'Password is required' }).min(1, 'Password is required'),
});

export const updateSettingsSchema = z
  .object({
    profileVisibility: z
      .enum(['public', 'followers', 'private'], {
        message: 'Profile visibility must be public, followers, or private.',
      })
      .optional(),
    defaultCollectionVisibility: z
      .enum(['public', 'private'], {
        message: 'Default collection visibility must be public or private.',
      })
      .optional(),
    defaultExhibitionVisibility: z
      .enum(['public', 'unlisted', 'private'], {
        message: 'Default exhibition visibility must be public, unlisted, or private.',
      })
      .optional(),
    allowFollows: z.boolean({ message: 'Allow follows must be true or false.' }).optional(),
    showFollowLists: z
      .boolean({ message: 'Show follow lists must be true or false.' })
      .optional(),
    allowComments: z
      .enum(['everyone', 'followers', 'none'], {
        message: 'Comment permission must be everyone, followers, or none.',
      })
      .optional(),
    notifications: z
      .object({
        follow: z.boolean().optional(),
        comment: z.boolean().optional(),
        exhibitionLike: z.boolean().optional(),
        collectionLike: z.boolean().optional(),
        newExhibition: z.boolean().optional(),
        privateInvite: z.boolean().optional(),
      })
      .optional(),
  })
  .refine((body) => Object.keys(body).length > 0, {
    message: 'Nothing to update',
  });
