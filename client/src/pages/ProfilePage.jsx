// Profile page (/profile, logged-in users): account details and counts, changing the username and the
// password, and deleting the account (asks for the password again in a dialog).
import { startTransition, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { getApiError } from '../api/http.js';
import { changePassword, deleteAccount, getProfile, updateProfile } from '../api/users.js';
import Button from '../components/ui/Button.jsx';
import ErrorMessage from '../components/ui/ErrorMessage.jsx';
import Input from '../components/ui/Input.jsx';
import Modal from '../components/ui/Modal.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useFetch } from '../hooks/useFetch.js';
import { formatDate, formatNumber } from '../utils/format.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const USERNAME_MIN = 3;
const USERNAME_MAX = 30;
const PASSWORD_MIN = 8;

// Field errors from the server ({ username: '...' }), or the message for the whole form
function readError(err) {
  const apiError = getApiError(err);
  const hasFields = Object.keys(apiError.fieldErrors).length > 0;
  return { fields: apiError.fieldErrors, form: hasFields ? '' : apiError.message };
}

function Section({ id, title, description, children, tone = 'default' }) {
  const border = tone === 'danger' ? 'border-red-700/30' : 'border-ink/10';
  return (
    <section aria-labelledby={id} className={`rounded-2xl border ${border} p-5 sm:p-6`}>
      <h2
        id={id}
        className={`font-serif text-2xl ${tone === 'danger' ? 'text-red-800' : 'text-ink'}`}
      >
        {title}
      </h2>
      {description && <p className="mt-1 text-sm text-ink-soft">{description}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

// The label comes first for screen readers (dt before dd); flex-col-reverse shows the number on top
function Stat({ value, label }) {
  return (
    <div className="flex flex-col-reverse rounded-xl bg-cream-dark/60 px-3 py-3 sm:px-4">
      <dt className="mt-0.5 text-xs text-ink-soft sm:text-sm">{label}</dt>
      <dd className="font-serif text-2xl text-ink sm:text-3xl">{formatNumber(value)}</dd>
    </div>
  );
}

function UsernameForm({ user, onSaved }) {
  const [username, setUsername] = useState(user.username);
  const [errors, setErrors] = useState({ fields: {}, form: '' });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const clean = username.trim();
    if (clean.length < USERNAME_MIN || clean.length > USERNAME_MAX) {
      setErrors({
        fields: { username: `Username must be ${USERNAME_MIN} to ${USERNAME_MAX} characters` },
        form: '',
      });
      return;
    }
    setSaving(true);
    setSaved(false);
    setErrors({ fields: {}, form: '' });
    try {
      const changed = await updateProfile({ username: clean });
      setUsername(changed.username);
      onSaved(changed);
      setSaved(true);
    } catch (err) {
      setErrors(readError(err));
    } finally {
      setSaving(false);
    }
  }

  const unchanged = username.trim() === user.username;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <Input
        label="Username"
        name="username"
        autoComplete="username"
        value={username}
        maxLength={USERNAME_MAX}
        hint={`${USERNAME_MIN} to ${USERNAME_MAX} characters. Shown on your exhibitions and comments.`}
        error={errors.fields.username}
        onChange={(event) => {
          setUsername(event.target.value);
          setSaved(false);
          setErrors({ fields: {}, form: '' });
        }}
      />
      <div>
        <p className="mb-1 text-sm font-medium text-ink">Email</p>
        <p className="text-ink-soft">{user.email}</p>
      </div>
      <ErrorMessage message={errors.form} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={saving} disabled={unchanged}>
          Save username
        </Button>
        <p role="status" className="text-sm text-ink-soft">
          {saved && 'Username saved.'}
        </p>
      </div>
    </form>
  );
}

const EMPTY_PASSWORDS = { currentPassword: '', newPassword: '', confirmPassword: '' };

function PasswordForm() {
  const [form, setForm] = useState(EMPTY_PASSWORDS);
  const [errors, setErrors] = useState({ fields: {}, form: '' });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((old) => ({ ...old, [name]: value }));
    setSaved(false);
    setErrors((old) => ({ fields: { ...old.fields, [name]: undefined }, form: '' }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const fields = {};
    if (!form.currentPassword) fields.currentPassword = 'Current password is required';
    if (form.newPassword.length < PASSWORD_MIN) {
      fields.newPassword = `Password must be at least ${PASSWORD_MIN} characters`;
    }
    if (form.confirmPassword !== form.newPassword) {
      fields.confirmPassword = 'The two new passwords are not the same';
    }
    if (Object.keys(fields).length > 0) {
      setErrors({ fields, form: '' });
      return;
    }
    setSaving(true);
    setErrors({ fields: {}, form: '' });
    try {
      await changePassword(form);
      setForm(EMPTY_PASSWORDS);
      setSaved(true);
    } catch (err) {
      setErrors(readError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <Input
        label="Current password"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        value={form.currentPassword}
        error={errors.fields.currentPassword}
        onChange={updateField}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="New password"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          hint={`At least ${PASSWORD_MIN} characters.`}
          value={form.newPassword}
          error={errors.fields.newPassword}
          onChange={updateField}
        />
        <Input
          label="Repeat new password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={form.confirmPassword}
          error={errors.fields.confirmPassword}
          onChange={updateField}
        />
      </div>
      <ErrorMessage message={errors.form} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={saving}>
          Change password
        </Button>
        <p role="status" className="text-sm text-ink-soft">
          {saved && 'Password changed.'}
        </p>
      </div>
    </form>
  );
}

function DeleteAccount({ onDeleted }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({ fields: {}, form: '' });
  const [deleting, setDeleting] = useState(false);
  const passwordRef = useRef(null);

  // Start in the password field (the dialog itself takes the focus first, so this runs after it)
  useEffect(() => {
    if (open) passwordRef.current?.focus();
  }, [open]);

  function close() {
    if (deleting) return;
    setOpen(false);
    setPassword('');
    setErrors({ fields: {}, form: '' });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!password) {
      setErrors({ fields: { password: 'Enter your password to confirm' }, form: '' });
      return;
    }
    setDeleting(true);
    setErrors({ fields: {}, form: '' });
    try {
      await deleteAccount({ password });
      onDeleted();
    } catch (err) {
      setErrors(readError(err));
      setDeleting(false);
    }
  }

  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>
        Delete my account
      </Button>

      <Modal open={open} onClose={close} title="Delete your account?">
        <form onSubmit={handleSubmit} noValidate>
          <p className="text-ink-soft">This deletes, for good:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-soft">
            <li>your account and your exhibitions, with their likes, comments and reactions</li>
            <li>the photos you made in PhotoStudio</li>
            <li>your likes, comments and reactions on other exhibitions</li>
          </ul>
          <p className="mt-3 text-sm font-medium text-ink">This cannot be undone.</p>
          <Input
            className="mt-5"
            ref={passwordRef}
            label="Your password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            error={errors.fields.password}
            onChange={(event) => {
              setPassword(event.target.value);
              setErrors({ fields: {}, form: '' });
            }}
          />
          <ErrorMessage message={errors.form} className="mt-4" />
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button variant="secondary" onClick={close} disabled={deleting}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={deleting}>
              Delete account
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

export default function ProfilePage() {
  useDocumentTitle('Profile');
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useFetch(({ signal }) => getProfile({ signal }), []);

  // Same as logging out from the navbar: one transition, so /profile does not send us to /login first
  function handleDeleted() {
    startTransition(() => {
      navigate('/', { replace: true });
      logout();
    });
  }

  const stats = data?.stats;
  const profile = data?.user ?? user;

  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-serif text-4xl text-ink">Your profile</h1>
      <p className="mt-2 text-ink-soft">
        Signed in as <span className="font-medium text-ink">{user.username}</span>
        {profile?.role === 'admin' && (
          <span className="ml-2 rounded-full bg-brass/15 px-2 py-0.5 text-xs font-medium text-brass">
            Admin
          </span>
        )}
      </p>

      <div className="mt-8 space-y-8">
        <Section id="profile-overview" title="Overview">
          {loading && !data ? (
            <Spinner label="Loading your profile…" />
          ) : error ? (
            <ErrorMessage message={error} onRetry={reload} />
          ) : (
            <>
              <dl className="grid grid-cols-3 gap-2 sm:gap-3">
                <Stat value={stats.exhibitions} label="Exhibitions" />
                <Stat value={stats.publishedExhibitions} label="Published" />
                <Stat value={stats.photos} label="Photos" />
              </dl>
              <dl className="mt-5 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-ink-soft">Role</dt>
                  <dd className="text-ink">{profile.role === 'admin' ? 'Admin' : 'Curator'}</dd>
                </div>
                <div>
                  <dt className="text-ink-soft">Member since</dt>
                  <dd className="text-ink">{formatDate(profile.createdAt)}</dd>
                </div>
              </dl>
            </>
          )}
        </Section>

        <Section id="profile-account" title="Account">
          <UsernameForm user={user} onSaved={updateUser} />
        </Section>

        <Section id="profile-password" title="Password">
          <PasswordForm />
        </Section>

        <Section
          id="profile-danger"
          title="Danger zone"
          description="Deleting your account removes everything you made on Vernissage."
          tone="danger"
        >
          <DeleteAccount onDeleted={handleDeleted} />
        </Section>
      </div>
    </main>
  );
}
