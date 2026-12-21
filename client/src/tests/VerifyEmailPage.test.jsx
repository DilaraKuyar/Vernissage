import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import ResetPasswordPage from '../pages/ResetPasswordPage.jsx';
import VerifyEmailPage from '../pages/VerifyEmailPage.jsx';

vi.mock('../hooks/useAuth.js', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../api/auth.js', () => ({
  resendVerification: vi.fn(),
  forgotPassword: vi.fn(),
  verifyResetCode: vi.fn(),
  resetPassword: vi.fn(),
}));

import { resendVerification, resetPassword, verifyResetCode } from '../api/auth.js';
import { useAuth } from '../hooks/useAuth.js';

describe('VerifyEmailPage', () => {
  it('submits the 6-digit verification code and triggers resend with cooldown', async () => {
    const verifyEmail = vi.fn().mockResolvedValueOnce({ username: 'dilara' });
    useAuth.mockReturnValue({ user: null, loading: false, verifyEmail });
    resendVerification.mockResolvedValueOnce({
      message: 'A new 6-digit verification code has been sent to your email.',
    });

    render(
      <MemoryRouter
        initialEntries={[{ pathname: '/verify-email', state: { email: 'dilara@example.com' } }]}
      >
        <Routes>
          <Route path="/verify-email" element={<VerifyEmailPage />} />
        </Routes>
      </MemoryRouter>
    );

    const codeInput = screen.getByLabelText('6-digit verification code');
    fireEvent.change(codeInput, { target: { value: '482910' } });
    fireEvent.click(screen.getByRole('button', { name: /Verify & sign in/i }));

    await waitFor(() =>
      expect(verifyEmail).toHaveBeenCalledWith({ email: 'dilara@example.com', code: '482910' })
    );

    fireEvent.click(screen.getByRole('button', { name: 'Resend verification code' }));
    await waitFor(() =>
      expect(resendVerification).toHaveBeenCalledWith({ email: 'dilara@example.com' })
    );
    expect(await screen.findByText(/A new 6-digit verification code/i)).toBeInTheDocument();
  });
});

describe('ResetPasswordPage', () => {
  it('verifies 6-digit code in step 1, then saves new password in step 2 and redirects to /login', async () => {
    useAuth.mockReturnValue({ user: null, loading: false });
    verifyResetCode.mockResolvedValueOnce({ valid: true });
    resetPassword.mockResolvedValueOnce({ message: 'Password updated' });

    render(
      <MemoryRouter
        initialEntries={[{ pathname: '/reset-password', state: { email: 'dilara@example.com' } }]}
      >
        <Routes>
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/login" element={<div>Login destination</div>} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText('6-digit reset code'), {
      target: { value: '654321' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Continue to new password' }));

    await waitFor(() =>
      expect(verifyResetCode).toHaveBeenCalledWith({
        email: 'dilara@example.com',
        code: '654321',
      })
    );

    fireEvent.change(await screen.findByLabelText('New password'), {
      target: { value: 'NewStrongPass123' },
    });
    fireEvent.change(screen.getByLabelText('Confirm new password'), {
      target: { value: 'NewStrongPass123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }));

    await waitFor(() =>
      expect(resetPassword).toHaveBeenCalledWith({
        email: 'dilara@example.com',
        code: '654321',
        newPassword: 'NewStrongPass123',
      })
    );
    expect(await screen.findByText('Login destination')).toBeInTheDocument();
  });
});
