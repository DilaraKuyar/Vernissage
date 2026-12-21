// Email verification page (/verify-email): 6-digit code entry, link auto-verification (?email&code),
// and resend cooldown timer. Matches LoginPage / RegisterPage museum editorial styling.
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import { resendVerification } from '../api/auth.js';
import { getApiError } from '../api/http.js';
import { SessionCheck } from '../components/layout/ProtectedRoute.jsx';
import Button from '../components/ui/Button.jsx';
import ErrorMessage from '../components/ui/ErrorMessage.jsx';
import Input from '../components/ui/Input.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

function returnPath(state) {
  const from = state?.from;
  if (!from?.pathname || ['/login', '/register', '/verify-email'].includes(from.pathname)) {
    return '/';
  }
  return `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`;
}

export default function VerifyEmailPage() {
  useDocumentTitle('Verify your email');
  const { user, loading, verifyEmail } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const initialEmail = (
    location.state?.email ||
    searchParams.get('email') ||
    ''
  ).trim();
  const initialCode = (searchParams.get('code') || '').replace(/\D/g, '').slice(0, 6);

  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState(initialCode);
  const [devCode, setDevCode] = useState(location.state?.devCode || '');
  const [notice, setNotice] = useState(location.state?.notice || '');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const autoSubmitted = useRef(false);

  // Cooldown timer for the "Resend code" button
  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  // If the user arrived via the verification link in their email (?email=...&code=123456), verify automatically
  useEffect(() => {
    if (autoSubmitted.current || user || loading) return;
    if (initialEmail && /^\d{6}$/.test(initialCode)) {
      autoSubmitted.current = true;
      setSubmitting(true);
      verifyEmail({ email: initialEmail, code: initialCode }).catch((err) => {
        setFormError(getApiError(err, 'Verification failed. Please request a new code.').message);
        setSubmitting(false);
      });
    }
  }, [initialEmail, initialCode, user, loading, verifyEmail]);

  if (user) return <Navigate to={returnPath(location.state)} replace />;
  if (loading) return <SessionCheck />;

  async function handleSubmit(event) {
    event.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = code.replace(/\D/g, '');
    const errs = {};
    if (!cleanEmail) errs.email = 'Enter your email address.';
    if (!/^\d{6}$/.test(cleanCode)) errs.code = 'Enter the 6-digit code from your email.';
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSubmitting(true);
    setFormError('');
    setFieldErrors({});
    try {
      await verifyEmail({ email: cleanEmail, code: cleanCode });
      // Success: AuthContext sets user and <Navigate> above redirects cleanly
    } catch (err) {
      const apiError = getApiError(err);
      if (Object.keys(apiError.fieldErrors).length > 0) {
        setFieldErrors(apiError.fieldErrors);
      } else {
        setFormError(apiError.message);
      }
      setSubmitting(false);
    }
  }

  async function handleResend() {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setFieldErrors({ email: 'Enter your email address first.' });
      return;
    }
    setResending(true);
    setFormError('');
    setNotice('');
    try {
      const res = await resendVerification({ email: cleanEmail });
      setNotice(res.message || 'A new verification code has been sent.');
      if (res.devCode) setDevCode(res.devCode);
      setCooldown(60);
    } catch (err) {
      setFormError(getApiError(err, 'Could not resend verification code.').message);
    } finally {
      setResending(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-14 sm:py-20">
      <div className="rounded-3xl border border-ink/12 bg-ivory/88 p-7 shadow-[0_20px_50px_-24px_rgba(31,26,22,0.18)] backdrop-blur-md sm:p-9">
        <div className="flex items-center gap-3">
          <p className="text-xs font-medium tracking-[0.24em] text-ink-soft uppercase">
            Email Verification
          </p>
          <span
            aria-hidden="true"
            className="h-px w-14 bg-linear-to-r from-antique-gold/80 to-transparent"
          />
        </div>
        <h1 className="mt-3 font-serif text-4xl font-normal text-ink">Check your inbox</h1>
        <p className="mt-2 text-sm text-ink-soft">
          Enter the 6-digit verification code we sent to{' '}
          <span className="font-medium text-ink">{email || 'your email address'}</span>.
        </p>

        {notice && (
          <p
            role="status"
            className="mt-5 rounded-xl border border-antique-gold/40 bg-antique-gold/10 px-4 py-3 text-sm text-ink"
          >
            {notice}
          </p>
        )}

        {devCode && (
          <p className="mt-4 rounded-xl border border-ink/15 bg-sand/55 px-4 py-3 text-xs leading-relaxed text-ink">
            Local dev mode (no SMTP / Resend key set in <code>server/.env</code>): your code is{' '}
            <strong className="font-mono text-sm tracking-widest">{devCode}</strong>.
          </p>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setFieldErrors((old) => ({ ...old, email: undefined }));
            }}
            error={fieldErrors.email}
          />
          <Input
            label="6-digit verification code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
              setFieldErrors((old) => ({ ...old, code: undefined }));
            }}
            error={fieldErrors.code}
            className="font-mono tracking-[0.3em]"
          />
          <ErrorMessage message={formError} />
          <Button type="submit" size="lg" loading={submitting} className="w-full">
            Verify &amp; sign in
          </Button>
        </form>

        <div className="mt-6 flex items-center justify-between gap-3 border-t border-ink/10 pt-5 text-sm">
          <button
            type="button"
            disabled={resending || cooldown > 0}
            onClick={handleResend}
            className="font-medium text-ink underline decoration-antique-gold underline-offset-4 hover:text-slate-blue disabled:cursor-not-allowed disabled:opacity-50"
          >
            {resending
              ? 'Sending…'
              : cooldown > 0
                ? `Resend in ${cooldown}s`
                : 'Resend verification code'}
          </button>
          <Link
            to="/login"
            state={location.state}
            className="text-ink-soft hover:text-ink hover:underline"
          >
            Back to log in
          </Link>
        </div>
      </div>
    </main>
  );
}
