// Two-step Reset Password page (/reset-password):
// Step 1: Enter the 6-digit code sent by email (or auto-verify from ?email&code link) + Resend cooldown.
// Step 2: Set and confirm the new password, then redirect cleanly to /login with a success notice.
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { forgotPassword, resetPassword, verifyResetCode } from '../api/auth.js';
import { getApiError } from '../api/http.js';
import { SessionCheck } from '../components/layout/ProtectedRoute.jsx';
import Button from '../components/ui/Button.jsx';
import ErrorMessage from '../components/ui/ErrorMessage.jsx';
import Input from '../components/ui/Input.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const PASSWORD_MIN = 8;

export default function ResetPasswordPage() {
  useDocumentTitle('Reset password');
  const { user, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialEmail = (location.state?.email || searchParams.get('email') || '').trim();
  const initialCode = (searchParams.get('code') || '').replace(/\D/g, '').slice(0, 6);

  const [step, setStep] = useState('code'); // 'code' | 'password'
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState(initialCode);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [devCode, setDevCode] = useState(location.state?.devCode || '');
  const [notice, setNotice] = useState(location.state?.notice || '');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const autoChecked = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  // If user opened the email link (?email=...&code=123456), verify the code automatically and advance to Step 2
  useEffect(() => {
    if (autoChecked.current || user || loading) return;
    if (initialEmail && /^\d{6}$/.test(initialCode)) {
      autoChecked.current = true;
      setSubmitting(true);
      verifyResetCode({ email: initialEmail.toLowerCase(), code: initialCode })
        .then(() => {
          setStep('password');
          setNotice('Code verified. Choose your new password below.');
        })
        .catch((err) => {
          setFormError(getApiError(err, 'Invalid or expired reset code.').message);
        })
        .finally(() => setSubmitting(false));
    }
  }, [initialEmail, initialCode, user, loading]);

  if (user) return <Navigate to="/" replace />;
  if (loading) return <SessionCheck />;

  async function handleVerifyCode(event) {
    event.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = code.replace(/\D/g, '');
    const errs = {};
    if (!cleanEmail) errs.email = 'Enter your email address.';
    if (!/^\d{6}$/.test(cleanCode)) errs.code = 'Enter the 6-digit reset code.';
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSubmitting(true);
    setFormError('');
    setFieldErrors({});
    try {
      await verifyResetCode({ email: cleanEmail, code: cleanCode });
      setEmail(cleanEmail);
      setCode(cleanCode);
      setStep('password');
      setNotice('Code verified. Now set your new password.');
    } catch (err) {
      const apiError = getApiError(err);
      if (Object.keys(apiError.fieldErrors).length > 0) setFieldErrors(apiError.fieldErrors);
      else setFormError(apiError.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault();
    const errs = {};
    if (newPassword.length < PASSWORD_MIN) {
      errs.newPassword = `Password must be at least ${PASSWORD_MIN} characters.`;
    }
    if (newPassword !== confirmPassword) {
      errs.confirmPassword = 'Passwords do not match.';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSubmitting(true);
    setFormError('');
    setFieldErrors({});
    try {
      await resetPassword({
        email: email.trim().toLowerCase(),
        code: code.replace(/\D/g, ''),
        newPassword,
      });
      navigate('/login', {
        replace: true,
        state: {
          reason: 'password_reset',
          from: location.state?.from,
        },
      });
    } catch (err) {
      const apiError = getApiError(err);
      if (apiError.code === 'CODE_EXPIRED' || apiError.code === 'INVALID_CODE') {
        setStep('code');
      }
      if (Object.keys(apiError.fieldErrors).length > 0) setFieldErrors(apiError.fieldErrors);
      else setFormError(apiError.message);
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
      const res = await forgotPassword({ email: cleanEmail });
      setNotice(res.message || 'A new 6-digit reset code has been sent.');
      if (res.devCode) setDevCode(res.devCode);
      setCooldown(60);
    } catch (err) {
      setFormError(getApiError(err, 'Could not resend reset code.').message);
    } finally {
      setResending(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-14 sm:py-20">
      <div className="rounded-3xl border border-ink/12 bg-ivory/88 p-7 shadow-[0_20px_50px_-24px_rgba(31,26,22,0.18)] backdrop-blur-md sm:p-9">
        <div className="flex items-center gap-3">
          <p className="text-xs font-medium tracking-[0.24em] text-ink-soft uppercase">
            {step === 'code' ? 'Step 1 of 2 · Verify Code' : 'Step 2 of 2 · New Password'}
          </p>
          <span
            aria-hidden="true"
            className="h-px w-14 bg-linear-to-r from-antique-gold/80 to-transparent"
          />
        </div>
        <h1 className="mt-3 font-serif text-4xl font-normal text-ink">
          {step === 'code' ? 'Enter reset code' : 'Choose a new password'}
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          {step === 'code'
            ? `Enter the 6-digit code sent to ${email || 'your email address'}.`
            : `Create a new password for ${email}.`}
        </p>

        {notice && (
          <p
            role="status"
            className="mt-5 rounded-xl border border-antique-gold/40 bg-antique-gold/10 px-4 py-3 text-sm text-ink"
          >
            {notice}
          </p>
        )}

        {step === 'code' && devCode && (
          <p className="mt-4 rounded-xl border border-ink/15 bg-sand/55 px-4 py-3 text-xs leading-relaxed text-ink">
            Local dev mode (no SMTP / Resend key set in <code>server/.env</code>): your reset code
            is <strong className="font-mono text-sm tracking-widest">{devCode}</strong>.
          </p>
        )}

        {step === 'code' ? (
          <form onSubmit={handleVerifyCode} noValidate className="mt-7 space-y-5">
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
              label="6-digit reset code"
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
              Continue to new password
            </Button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} noValidate className="mt-7 space-y-5">
            <Input
              label="New password"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              hint="At least 8 characters."
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setFieldErrors((old) => ({ ...old, newPassword: undefined }));
              }}
              error={fieldErrors.newPassword}
            />
            <Input
              label="Confirm new password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setFieldErrors((old) => ({ ...old, confirmPassword: undefined }));
              }}
              error={fieldErrors.confirmPassword}
            />
            <ErrorMessage message={formError} />
            <Button type="submit" size="lg" loading={submitting} className="w-full">
              Save new password
            </Button>
          </form>
        )}

        <div className="mt-6 flex items-center justify-between gap-3 border-t border-ink/10 pt-5 text-sm">
          {step === 'code' ? (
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
                  : 'Resend reset code'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setStep('code');
                setFormError('');
              }}
              className="text-ink-soft hover:text-ink hover:underline"
            >
              ← Use a different code
            </button>
          )}
          <Link to="/login" className="text-ink-soft hover:text-ink hover:underline">
            Back to log in
          </Link>
        </div>
      </div>
    </main>
  );
}
