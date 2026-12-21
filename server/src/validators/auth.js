// Zod schemas for register and login. The username and password rules are shared with the profile
// endpoints (validators/users.js).
import { z } from 'zod';

export const usernameField = z
  .string({ message: 'Username is required' })
  .trim()
  .min(3, 'Username must be at least 3 characters')
  .max(30, 'Username must be at most 30 characters');

export const newPasswordField = z
  .string({ message: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long');

const emailField = z
  .string({ message: 'Email is required' })
  .trim()
  .toLowerCase()
  .email('Invalid email address');

export const registerSchema = z.object({
  username: usernameField,
  email: emailField,
  password: newPasswordField,
});

export const loginSchema = z.object({
  email: emailField,
  password: z.string({ message: 'Password is required' }).min(1, 'Password is required'),
});

export const verifyEmailSchema = z.object({
  email: emailField,
  code: z
    .string({ message: 'Enter the 6-digit verification code' })
    .trim()
    .regex(/^\d{6}$/, 'Verification code must be 6 digits'),
});

export const resendVerificationSchema = z.object({
  email: emailField,
});

export const forgotPasswordSchema = z.object({
  email: emailField,
});

export const verifyResetCodeSchema = z.object({
  email: emailField,
  code: z
    .string({ message: 'Enter the 6-digit reset code' })
    .trim()
    .regex(/^\d{6}$/, 'Reset code must be 6 digits'),
});

export const resetPasswordSchema = z.object({
  email: emailField,
  code: z
    .string({ message: 'Enter the 6-digit reset code' })
    .trim()
    .regex(/^\d{6}$/, 'Reset code must be 6 digits'),
  newPassword: newPasswordField,
});
