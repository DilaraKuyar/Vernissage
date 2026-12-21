import { describe, expect, it } from 'vitest';
import {
  codesMatch,
  generateVerificationCode,
  hashVerificationCode,
} from '../controllers/auth.js';
import {
  forgotPasswordSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  verifyResetCodeSchema,
} from '../validators/auth.js';

describe('email verification code helpers & validators', () => {
  it('generates 6-digit numeric codes and verifies SHA-256 hashes safely', () => {
    const code = generateVerificationCode();
    expect(code).toMatch(/^\d{6}$/);

    const hash = hashVerificationCode(code);
    expect(codesMatch(hash, code)).toBe(true);
    expect(codesMatch(hash, '000000')).toBe(code === '000000');
    expect(codesMatch(null, code)).toBe(false);
    expect(codesMatch(hash, '')).toBe(false);
  });

  it('validates verify-email and resend-verification request schemas', () => {
    expect(
      verifyEmailSchema.safeParse({ email: 'USER@Example.com', code: '123456' })
    ).toMatchObject({
      success: true,
      data: { email: 'user@example.com', code: '123456' },
    });
    expect(verifyEmailSchema.safeParse({ email: 'user@example.com', code: '12345' }).success).toBe(
      false
    );
    expect(verifyEmailSchema.safeParse({ email: 'user@example.com', code: 'abcdef' }).success).toBe(
      false
    );
    expect(resendVerificationSchema.safeParse({ email: 'user@example.com' }).success).toBe(true);
    expect(resendVerificationSchema.safeParse({ email: 'not-an-email' }).success).toBe(false);

    expect(forgotPasswordSchema.safeParse({ email: 'user@example.com' }).success).toBe(true);
    expect(
      verifyResetCodeSchema.safeParse({ email: 'user@example.com', code: '654321' }).success
    ).toBe(true);
    expect(
      resetPasswordSchema.safeParse({
        email: 'user@example.com',
        code: '654321',
        newPassword: 'NewPassword123',
      }).success
    ).toBe(true);
    expect(
      resetPasswordSchema.safeParse({
        email: 'user@example.com',
        code: '654321',
        newPassword: 'short',
      }).success
    ).toBe(false);
  });
});
