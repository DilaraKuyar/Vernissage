// Log in page (/login): email and password; afterwards the user goes back to the page they came from.
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { getApiError } from '../api/http.js';
import { SessionCheck } from '../components/layout/ProtectedRoute.jsx';
import Button from '../components/ui/Button.jsx';
import ErrorMessage from '../components/ui/ErrorMessage.jsx';
import Input from '../components/ui/Input.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

// The page that sent the user here (ProtectedRoute puts it in the router state), or the home page
function returnPath(state) {
  const from = state?.from;
  if (!from?.pathname || ['/login', '/register'].includes(from.pathname)) return '/';
  return `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`;
}

// Why the user was sent here: a page that needs an account, an old token, or a completed reset
const NOTICES = {
  protected: 'Please log in to continue.',
  expired: 'Your session has expired. Please log in again.',
  password_reset: 'Your password has been updated. Please log in with your new password.',
};

export default function LoginPage() {
  useDocumentTitle('Log in');
  const { user, loading, login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Already logged in (or just logged in): go back to where the user wanted to be
  if (user) return <Navigate to={returnPath(location.state)} replace />;
  if (loading) return <SessionCheck />;

  function updateField(event) {
    const { name, value } = event.target;
    setForm((old) => ({ ...old, [name]: value }));
    // Typing in a field hides its old error
    setFieldErrors((old) => (old[name] ? { ...old, [name]: undefined } : old));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setFormError('');
    setFieldErrors({});
    try {
      await login(form);
      // Success: AuthContext now has the user and the <Navigate> above takes over
    } catch (err) {
      const apiError = getApiError(err);
      if (apiError.code === 'EMAIL_NOT_VERIFIED') {
        navigate('/verify-email', {
          state: {
            email: form.email.trim().toLowerCase(),
            notice: apiError.message,
            from: location.state?.from,
          },
        });
        return;
      }
      if (apiError.code === 'INVALID_CREDENTIALS') {
        // The server does not say which one was wrong (on purpose), so show it under the password
        setFieldErrors({ password: apiError.message });
      } else if (Object.keys(apiError.fieldErrors).length > 0) {
        setFieldErrors(apiError.fieldErrors);
      } else {
        setFormError(apiError.message);
      }
      setSubmitting(false);
    }
  }

  const notice = NOTICES[location.state?.reason] ?? '';

  return (
    <main className="mx-auto w-full max-w-md px-4 py-14 sm:py-20">
      <div className="rounded-3xl border border-ink/12 bg-ivory/88 p-7 shadow-[0_20px_50px_-24px_rgba(31,26,22,0.18)] backdrop-blur-md sm:p-9">
        <div className="flex items-center gap-3">
          <p className="text-xs font-medium tracking-[0.24em] text-ink-soft uppercase">
            Curator Access
          </p>
          <span
            aria-hidden="true"
            className="h-px w-14 bg-linear-to-r from-antique-gold/80 to-transparent"
          />
        </div>
        <h1 className="mt-3 font-serif text-4xl font-normal text-ink">Log in</h1>
        <p className="mt-2 text-ink-soft">Welcome back to Vernissage.</p>

        {notice && (
          <p className="mt-6 rounded-xl border border-antique-gold/40 bg-antique-gold/10 px-4 py-3 text-sm text-ink">
            {notice}
          </p>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={updateField}
            error={fieldErrors.email}
          />
          <div>
            <Input
              label="Password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={form.password}
              onChange={updateField}
              error={fieldErrors.password}
            />
            <div className="mt-1.5 text-right">
              <Link
                to="/forgot-password"
                state={{ email: form.email, from: location.state?.from }}
                className="text-xs font-medium text-ink-soft underline decoration-antique-gold/60 underline-offset-4 hover:text-ink"
              >
                Forgot password?
              </Link>
            </div>
          </div>
          <ErrorMessage message={formError} />
          <Button type="submit" size="lg" loading={submitting} className="w-full">
            Log in
          </Button>
        </form>

        <p className="mt-7 text-center text-sm text-ink-soft">
          New to Vernissage?{' '}
          <Link
            to="/register"
            state={location.state}
            className="font-medium text-ink underline decoration-antique-gold underline-offset-4 hover:text-slate-blue"
          >
            Create an account
          </Link>
        </p>
      </div>
    </main>
  );
}
