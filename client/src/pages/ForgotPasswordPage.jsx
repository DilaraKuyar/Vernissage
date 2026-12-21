// Forgot password page (/forgot-password): requests a 6-digit reset code by email and forwards
// the user to /reset-password to verify the code and choose a new password.
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { forgotPassword } from '../api/auth.js';
import { getApiError } from '../api/http.js';
import { SessionCheck } from '../components/layout/ProtectedRoute.jsx';
import Button from '../components/ui/Button.jsx';
import ErrorMessage from '../components/ui/ErrorMessage.jsx';
import Input from '../components/ui/Input.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export default function ForgotPasswordPage() {
  useDocumentTitle('Forgot password');
  const { user, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [email, setEmail] = useState(location.state?.email || '');
  const [fieldError, setFieldError] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;
  if (loading) return <SessionCheck />;

  async function handleSubmit(event) {
    event.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setFieldError('Enter the email address for your account.');
      return;
    }

    setSubmitting(true);
    setFieldError('');
    setFormError('');
    try {
      const res = await forgotPassword({ email: cleanEmail });
      navigate('/reset-password', {
        replace: true,
        state: {
          email: res.email || cleanEmail,
          devCode: res.devCode || '',
          notice: res.message || 'We sent a 6-digit reset code to your email.',
          from: location.state?.from,
        },
      });
    } catch (err) {
      const apiError = getApiError(err, 'Could not send reset code. Please try again.');
      if (apiError.fieldErrors?.email) setFieldError(apiError.fieldErrors.email);
      else setFormError(apiError.message);
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-14 sm:py-20">
      <div className="rounded-3xl border border-ink/12 bg-ivory/88 p-7 shadow-[0_20px_50px_-24px_rgba(31,26,22,0.18)] backdrop-blur-md sm:p-9">
        <div className="flex items-center gap-3">
          <p className="text-xs font-medium tracking-[0.24em] text-ink-soft uppercase">
            Account Recovery
          </p>
          <span
            aria-hidden="true"
            className="h-px w-14 bg-linear-to-r from-antique-gold/80 to-transparent"
          />
        </div>
        <h1 className="mt-3 font-serif text-4xl font-normal text-ink">Forgot password</h1>
        <p className="mt-2 text-sm text-ink-soft">
          Enter your email address and we&apos;ll send a 6-digit code to reset your password.
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setFieldError('');
            }}
            error={fieldError}
          />
          <ErrorMessage message={formError} />
          <Button type="submit" size="lg" loading={submitting} className="w-full">
            Send reset code
          </Button>
        </form>

        <p className="mt-7 text-center text-sm text-ink-soft">
          Remembered your password?{' '}
          <Link
            to="/login"
            state={location.state}
            className="font-medium text-ink underline decoration-antique-gold underline-offset-4 hover:text-slate-blue"
          >
            Back to log in
          </Link>
        </p>
      </div>
    </main>
  );
}
