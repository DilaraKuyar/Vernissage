// Zod schemas for the logged-in user's own account (/api/users/me).
import { z } from 'zod';
import { newPasswordField, usernameField } from './auth.js';

export const updateMeSchema = z.object({
  username: usernameField,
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
