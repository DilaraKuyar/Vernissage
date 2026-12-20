// Profile & settings page (/profile, logged-in users): profile picture upload/removal, curator bio,
// username, account stats, password change, and account deletion.
import { startTransition, useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { getApiError } from '../api/http.js';
import {
  changePassword,
  deleteAccount,
  deleteAvatar,
  getProfile,
  updateProfile,
  uploadAvatar,
} from '../api/users.js';
import {
  DeactivateAccount,
  NotificationPreferencesForm,
  PrivacySettingsForm,
} from '../components/settings/PrivacyAndNotificationSettings.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import ErrorMessage from '../components/ui/ErrorMessage.jsx';
import Input from '../components/ui/Input.jsx';
import Modal from '../components/ui/Modal.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useFetch } from '../hooks/useFetch.js';
import { formatDate, formatNumber } from '../utils/format.js';
import { curatorPath } from '../utils/paths.js';

const USERNAME_MIN = 3;
const USERNAME_MAX = 30;
const BIO_MAX = 200;
const PASSWORD_MIN = 8;
const AVATAR_SIZE = 256;
const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Field errors from the server ({ username: '...' }), or the message for the whole form
function readError(err) {
  const apiError = getApiError(err);
  const hasFields = Object.keys(apiError.fieldErrors).length > 0;
  return { fields: apiError.fieldErrors, form: hasFields ? '' : apiError.message };
}

// Center-crops the chosen image into a crisp 256x256 square JPEG so uploads stay fast and tiny.
async function prepareAvatarBlob(file) {
  let source;
  if ('createImageBitmap' in window) {
    try {
      source = await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      source = null;
    }
  }
  if (!source) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      source = img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  try {
    const width = source.naturalWidth || source.width;
    const height = source.naturalHeight || source.height;
    const side = Math.min(width, height);
    const sx = (width - side) / 2;
    const sy = (height - side) / 2;
    const canvas = document.createElement('canvas');
    canvas.width = AVATAR_SIZE;
    canvas.height = AVATAR_SIZE;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(source, sx, sy, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    if (!blob) throw new Error('Could not process this image.');
    return blob;
  } finally {
    if (source && typeof source.close === 'function') source.close();
  }
}

function Section({ id, title, description, children, tone = 'default' }) {
  const border = tone === 'danger' ? 'border-red-700/30' : 'border-ink/10';
  return (
    <section
      aria-labelledby={id}
      className={`rounded-2xl border ${border} bg-ivory/86 p-5 shadow-sm shadow-ink/5 backdrop-blur-sm sm:p-6`}
    >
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
function Stat({ value, label, to }) {
  const inner = (
    <div className="flex flex-col-reverse rounded-xl bg-cream-dark/60 px-3 py-3 transition-colors hover:bg-cream-dark sm:px-4">
      <dt className="mt-0.5 text-xs text-ink-soft sm:text-sm">{label}</dt>
      <dd className="font-serif text-2xl text-ink sm:text-3xl">{formatNumber(value)}</dd>
    </div>
  );
  return to ? (
    <Link to={to} className="block rounded-xl focus-visible:outline-2 focus-visible:outline-brass">
      {inner}
    </Link>
  ) : (
    inner
  );
}

function AvatarSection({ user, onUpdated }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  async function handleFileChange(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    setStatus('');
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError('Please choose a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > MAX_SOURCE_BYTES) {
      setError('Please choose an image smaller than 10 MB.');
      return;
    }
    setBusy('uploading');
    try {
      const blob = await prepareAvatarBlob(file);
      const updated = await uploadAvatar(blob);
      onUpdated(updated);
      setStatus('Profile picture updated.');
    } catch (err) {
      setError(getApiError(err, err.message || 'Could not upload profile picture.').message);
    } finally {
      setBusy('');
    }
  }

  async function handleRemove() {
    setError('');
    setStatus('');
    setBusy('removing');
    try {
      const updated = await deleteAvatar();
      onUpdated(updated);
      setStatus('Profile picture removed.');
    } catch (err) {
      setError(getApiError(err, 'Could not remove profile picture.').message);
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <Avatar username={user.username} avatarUrl={user.avatarUrl} size="xl" />
      <div className="flex-1 space-y-3">
        <p className="text-sm text-ink-soft">
          Shown in the navigation bar and on your public curator profile. Square cropped
          automatically (JPG, PNG, or WebP).
        </p>
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_TYPES.join(',')}
            onChange={handleFileChange}
            className="sr-only"
            aria-label="Upload profile picture"
          />
          <Button
            variant="primary"
            size="sm"
            loading={busy === 'uploading'}
            disabled={Boolean(busy)}
            onClick={() => inputRef.current?.click()}
          >
            {user.avatarUrl ? 'Change photo' : 'Upload photo'}
          </Button>
          {user.avatarUrl && (
            <Button
              variant="secondary"
              size="sm"
              loading={busy === 'removing'}
              disabled={Boolean(busy)}
              onClick={handleRemove}
            >
              Remove
            </Button>
          )}
          {status && (
            <p role="status" className="text-sm text-ink-soft">
              {status}
            </p>
          )}
        </div>
        <ErrorMessage message={error} />
      </div>
    </div>
  );
}

function AccountForm({ user, onSaved }) {
  const bioId = useId();
  const [username, setUsername] = useState(user.username);
  const [bio, setBio] = useState(user.bio ?? '');
  const [errors, setErrors] = useState({ fields: {}, form: '' });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const cleanName = username.trim();
    const cleanBio = bio.trim();
    const fields = {};
    if (cleanName.length < USERNAME_MIN || cleanName.length > USERNAME_MAX) {
      fields.username = `Username must be ${USERNAME_MIN} to ${USERNAME_MAX} characters`;
    }
    if (cleanBio.length > BIO_MAX) {
      fields.bio = `Bio must be at most ${BIO_MAX} characters`;
    }
    if (Object.keys(fields).length > 0) {
      setErrors({ fields, form: '' });
      return;
    }

    setSaving(true);
    setSaved(false);
    setErrors({ fields: {}, form: '' });
    try {
      const changed = await updateProfile({ username: cleanName, bio: cleanBio });
      setUsername(changed.username);
      setBio(changed.bio ?? '');
      onSaved(changed);
      setSaved(true);
    } catch (err) {
      setErrors(readError(err));
    } finally {
      setSaving(false);
    }
  }

  const unchanged = username.trim() === user.username && bio.trim() === (user.bio ?? '');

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
          setErrors((old) => ({ fields: { ...old.fields, username: undefined }, form: '' }));
        }}
      />

      <div>
        <label htmlFor={bioId} className="mb-1 block text-sm font-medium text-ink">
          Curator bio
        </label>
        <textarea
          id={bioId}
          rows={3}
          maxLength={BIO_MAX}
          value={bio}
          placeholder="Tell visitors about the eras, artists, or stories you love to curate…"
          onChange={(event) => {
            setBio(event.target.value);
            setSaved(false);
            setErrors((old) => ({ fields: { ...old.fields, bio: undefined }, form: '' }));
          }}
          className="block w-full resize-y rounded-lg border border-ink/20 bg-cream px-3 py-2 text-base text-ink placeholder:text-ink-soft/60 focus:border-brass focus:outline-2 focus:outline-offset-0 focus:outline-brass"
        />
        <div className="mt-1 flex items-center justify-between gap-2 text-xs">
          {errors.fields.bio ? (
            <p className="text-red-700">{errors.fields.bio}</p>
          ) : (
            <p className="text-ink-soft">Visible on your public curator profile.</p>
          )}
          <span className="shrink-0 tabular-nums text-ink-soft">
            {bio.length}/{BIO_MAX}
          </span>
        </div>
      </div>

      <div>
        <p className="mb-1 text-sm font-medium text-ink">Email</p>
        <p className="text-ink-soft">{user.email}</p>
      </div>

      <ErrorMessage message={errors.form} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={saving} disabled={unchanged}>
          Save profile
        </Button>
        <p role="status" className="text-sm text-ink-soft">
          {saved && 'Profile saved.'}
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
  useDocumentTitle('Profile & Settings');
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const rawTab = params.get('tab');
  const tab = ['profile', 'privacy', 'notifications', 'security'].includes(rawTab)
    ? rawTab
    : 'profile';

  const { data, loading, error, reload } = useFetch(({ signal }) => getProfile({ signal }), []);

  function setTab(next) {
    setParams(next === 'profile' ? {} : { tab: next }, { replace: true });
  }

  function handleSignedOut() {
    startTransition(() => {
      navigate('/', { replace: true });
      logout();
    });
  }

  const stats = data?.stats;
  const profile = data?.user ?? user;

  return (
    <main className="mx-auto max-w-4xl px-4 py-12">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-ink/10 pb-6">
        <div className="flex items-center gap-4">
          <Avatar username={user.username} avatarUrl={user.avatarUrl} size="lg" />
          <div>
            <p className="text-xs font-medium tracking-[0.2em] text-brass uppercase">
              Account &amp; Privacy Settings
            </p>
            <h1 className="mt-0.5 font-serif text-3xl text-ink sm:text-4xl">{user.username}</h1>
            <p className="mt-0.5 text-sm text-ink-soft">
              {profile?.role === 'admin' ? 'Administrator' : 'Art Curator'}
              {profile?.createdAt && ` · Member since ${formatDate(profile.createdAt)}`}
            </p>
          </div>
        </div>

        <Button to={curatorPath(user.username)} variant="secondary" size="sm">
          View public profile →
        </Button>
      </header>

      <div role="tablist" aria-label="Settings sections" className="mt-6 flex flex-wrap gap-2">
        {[
          { id: 'profile', label: 'Profile & Bio' },
          { id: 'privacy', label: 'Privacy & Sharing' },
          { id: 'notifications', label: 'Notifications' },
          { id: 'security', label: 'Security & Account' },
        ].map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-antique-gold ${
                active
                  ? 'bg-ink text-ivory'
                  : 'border border-ink/15 bg-ivory/80 text-ink-soft hover:border-ink/35 hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="mt-8 space-y-8">
        {tab === 'profile' && (
          <>
            <Section id="profile-overview" title="Overview">
              {loading && !data ? (
                <Spinner label="Loading your profile…" />
              ) : error ? (
                <ErrorMessage message={error} onRetry={reload} />
              ) : (
                <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6 sm:gap-3">
                  <Stat value={stats.exhibitions} label="Exhibitions" to="/me" />
                  <Stat value={stats.publishedExhibitions} label="Published" to="/me" />
                  <Stat value={stats.photos} label="Studio Photos" />
                  <Stat value={stats.likedExhibitions ?? 0} label="Liked" to="/me?tab=liked" />
                  <Stat
                    value={stats.followersCount ?? 0}
                    label="Followers"
                    to="/feed?tab=followers"
                  />
                  <Stat
                    value={stats.followingCount ?? 0}
                    label="Following"
                    to="/feed?tab=following"
                  />
                </dl>
              )}
            </Section>

            <Section id="profile-avatar" title="Profile picture">
              <AvatarSection user={user} onUpdated={updateUser} />
            </Section>

            <Section id="profile-account" title="Account & Bio">
              <AccountForm user={user} onSaved={updateUser} />
            </Section>
          </>
        )}

        {tab === 'privacy' && (
          <Section
            id="profile-privacy"
            title="Privacy & Sharing"
            description="Control who can view your profile, default visibility for new rooms and collections, and how visitors interact with your work."
          >
            <PrivacySettingsForm user={profile} onSaved={updateUser} />
          </Section>
        )}

        {tab === 'notifications' && (
          <Section
            id="profile-notifications"
            title="Notification Preferences"
            description="Choose which platform activities generate notifications for your account."
          >
            <NotificationPreferencesForm user={profile} onSaved={updateUser} />
          </Section>
        )}

        {tab === 'security' && (
          <>
            <Section id="profile-password" title="Password & Security">
              <PasswordForm />
            </Section>

            <Section
              id="profile-deactivate"
              title="Account Status"
              description="Need a break? Pause your account temporarily without losing your exhibitions or collections."
            >
              <DeactivateAccount onDeactivated={handleSignedOut} />
            </Section>

            <Section
              id="profile-danger"
              title="Delete Account"
              description="Deleting your account permanently removes everything you made on Vernissage."
              tone="danger"
            >
              <DeleteAccount onDeleted={handleSignedOut} />
            </Section>
          </>
        )}
      </div>
    </main>
  );
}
