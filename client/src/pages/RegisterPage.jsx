// Sign up page (/register): username, email and password; the server's field errors show under each field.
import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { getApiError } from '../api/http.js';
import { SessionCheck } from '../components/layout/ProtectedRoute.jsx';
import Button from '../components/ui/Button.jsx';
import ErrorMessage from '../components/ui/ErrorMessage.jsx';
import Input from '../components/ui/Input.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

// The server answers 409 "email is already in use" without details, so we pick the field ourselves
const CONFLICT_MESSAGES = {
  username: 'This username is already taken.',
  email: 'An account with this email already exists.',
};

// The page that sent the user to log in / sign up, or the home page
function returnPath(state) {
  const from = state?.from;
  if (!from?.pathname || ['/login', '/register'].includes(from.pathname)) return '/';
  return `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`;
}

export default function RegisterPage() {
  useDocumentTitle('Create an account');
  const { user, loading, register } = useAuth();
  const location = useLocation();
  const [form, setForm] = useState({ username: '', email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to={returnPath(location.state)} replace />;
  if (loading) return <SessionCheck />;

  function updateField(event) {
    const { name, value } = event.target;
    setForm((old) => ({ ...old, [name]: value }));
    setFieldErrors((old) => (old[name] ? { ...old, [name]: undefined } : old));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setFormError('');
    setFieldErrors({});
    try {
      await register(form);
      // Success: the new user is logged in and the <Navigate> above takes over
    } catch (err) {
      const apiError = getApiError(err);
      const conflictField = Object.keys(CONFLICT_MESSAGES).find((field) =>
        apiError.message.startsWith(field)
      );
      if (apiError.code === 'CONFLICT' && conflictField) {
        setFieldErrors({ [conflictField]: CONFLICT_MESSAGES[conflictField] });
      } else if (Object.keys(apiError.fieldErrors).length > 0) {
        setFieldErrors(apiError.fieldErrors);
      } else {
        setFormError(apiError.message);
      }
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-12 sm:py-16">
      <h1 className="font-serif text-4xl text-ink">Create an account</h1>
      <p className="mt-2 text-ink-soft">
        Curate your own exhibitions from The Met's collection and share them.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
        <Input
          label="Username"
          name="username"
          autoComplete="username"
          hint="3 to 30 characters. Other visitors see it on your exhibitions."
          value={form.username}
          onChange={updateField}
          error={fieldErrors.username}
        />
        <Input
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={updateField}
          error={fieldErrors.email}
        />
        <Input
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters."
          value={form.password}
          onChange={updateField}
          error={fieldErrors.password}
        />
        <ErrorMessage message={formError} />
        <Button type="submit" size="lg" loading={submitting} className="w-full">
          Sign up
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-ink-soft">
        Already have an account?{' '}
        <Link
          to="/login"
          state={location.state}
          className="font-medium text-ink underline decoration-brass underline-offset-4"
        >
          Log in
        </Link>
      </p>
    </main>
  );
}
