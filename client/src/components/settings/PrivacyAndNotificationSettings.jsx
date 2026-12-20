// Comprehensive Privacy, Sharing, Follower Interaction, Notification Preferences,
// and Account Deactivation controls for ProfilePage (/profile).
import { useEffect, useRef, useState } from 'react';
import { getApiError } from '../../api/http.js';
import { deactivateAccount, updateSettings } from '../../api/users.js';
import Button from '../ui/Button.jsx';
import ErrorMessage from '../ui/ErrorMessage.jsx';
import Input from '../ui/Input.jsx';
import Modal from '../ui/Modal.jsx';

const DEFAULT_SETTINGS = {
  profileVisibility: 'public',
  defaultCollectionVisibility: 'private',
  defaultExhibitionVisibility: 'public',
  allowFollows: true,
  showFollowLists: true,
  allowComments: 'everyone',
  notifications: {
    follow: true,
    comment: true,
    exhibitionLike: true,
    collectionLike: true,
    newExhibition: true,
    privateInvite: true,
  },
};

function mergeSettings(raw) {
  const s = raw || {};
  return {
    ...DEFAULT_SETTINGS,
    ...s,
    notifications: {
      ...DEFAULT_SETTINGS.notifications,
      ...(s.notifications || {}),
    },
  };
}

function ToggleRow({ label, description, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-ink/12 bg-cream/65 px-4 py-3 transition-colors hover:border-ink/25">
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-ink-soft">{description}</span>}
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 size-4 shrink-0 accent-ink"
      />
    </label>
  );
}

function ChoiceGroup({ legend, hint, name, value, options, onChange }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-ink">{legend}</legend>
      {hint && <p className="text-xs text-ink-soft">{hint}</p>}
      <div className="grid gap-2 sm:grid-cols-3">
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <label
              key={opt.value}
              className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-2.5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-antique-gold ${
                active
                  ? 'border-ink bg-sand/55 ring-1 ring-ink'
                  : 'border-ink/15 bg-cream/65 hover:border-ink/35'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={opt.value}
                checked={active}
                onChange={() => onChange(opt.value)}
                className="mt-1 accent-ink"
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-ink">{opt.label}</span>
                <span className="block text-xs text-ink-soft">{opt.detail}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function PrivacySettingsForm({ user, onSaved }) {
  const [form, setForm] = useState(() => mergeSettings(user?.settings));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setForm(mergeSettings(user?.settings));
  }, [user?.settings]);

  function setField(key, value) {
    setForm((old) => ({ ...old, [key]: value }));
    setSaved(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      const updated = await updateSettings({
        profileVisibility: form.profileVisibility,
        defaultExhibitionVisibility: form.defaultExhibitionVisibility,
        defaultCollectionVisibility: form.defaultCollectionVisibility,
        allowFollows: form.allowFollows,
        showFollowLists: form.showFollowLists,
        allowComments: form.allowComments,
      });
      onSaved(updated);
      setSaved(true);
    } catch (err) {
      setError(getApiError(err, 'Could not save privacy settings.').message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <ChoiceGroup
        legend="Profile visibility"
        hint="Controls who can visit your curator page and browse your public exhibitions and collections."
        name="profileVisibility"
        value={form.profileVisibility}
        onChange={(v) => setField('profileVisibility', v)}
        options={[
          { value: 'public', label: 'Public', detail: 'Anyone can view your curator profile.' },
          {
            value: 'followers',
            label: 'Followers only',
            detail: 'Only people who follow you see your bio and works.',
          },
          { value: 'private', label: 'Private', detail: 'Your curator profile is hidden.' },
        ]}
      />

      <ChoiceGroup
        legend="Default exhibition visibility"
        hint="Applied automatically when you create a new exhibition (you can change it per exhibition)."
        name="defaultExhibitionVisibility"
        value={form.defaultExhibitionVisibility}
        onChange={(v) => setField('defaultExhibitionVisibility', v)}
        options={[
          { value: 'public', label: 'Public', detail: 'Discoverable in Explore.' },
          {
            value: 'unlisted',
            label: 'Unlisted',
            detail: 'Accessible only via secret invite link.',
          },
          { value: 'private', label: 'Private', detail: 'Only explicitly invited visitors.' },
        ]}
      />

      <ChoiceGroup
        legend="Default collection visibility"
        hint="Applied automatically when you create a new artwork collection."
        name="defaultCollectionVisibility"
        value={form.defaultCollectionVisibility}
        onChange={(v) => setField('defaultCollectionVisibility', v)}
        options={[
          { value: 'private', label: 'Private', detail: 'Only visible to you.' },
          { value: 'public', label: 'Public', detail: 'Shown on your curator profile.' },
        ]}
      />

      <div className="space-y-3 border-t border-ink/10 pt-5">
        <h3 className="font-serif text-lg text-ink">Follower &amp; visitor interactions</h3>
        <ToggleRow
          label="Allow others to follow me"
          description="Turn off to prevent new users from following your curator account."
          checked={form.allowFollows}
          onChange={(v) => setField('allowFollows', v)}
        />
        <ToggleRow
          label="Show followers & following lists on my profile"
          description="When off, only you can view your followers and following lists."
          checked={form.showFollowLists}
          onChange={(v) => setField('showFollowLists', v)}
        />
        <ChoiceGroup
          legend="Who can comment on my exhibitions"
          name="allowComments"
          value={form.allowComments}
          onChange={(v) => setField('allowComments', v)}
          options={[
            { value: 'everyone', label: 'Everyone', detail: 'Any signed-in visitor.' },
            { value: 'followers', label: 'Followers only', detail: 'Only people following you.' },
            { value: 'none', label: 'No one', detail: 'Disable comments on your rooms.' },
          ]}
        />
      </div>

      <ErrorMessage message={error} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={saving}>
          Save privacy settings
        </Button>
        {saved && (
          <p role="status" className="text-sm text-olive">
            Privacy settings saved.
          </p>
        )}
      </div>
    </form>
  );
}

const NOTIFICATION_ROWS = [
  {
    key: 'follow',
    label: 'New followers',
    description: 'Notify me when someone starts following my profile.',
  },
  {
    key: 'comment',
    label: 'Comments on my exhibitions',
    description: 'Notify me when a visitor leaves a comment on one of my rooms.',
  },
  {
    key: 'exhibitionLike',
    label: 'Likes on my exhibitions',
    description: 'Notify me when someone likes one of my exhibitions.',
  },
  {
    key: 'collectionLike',
    label: 'Likes on my collections',
    description: 'Notify me when someone likes one of my public collections.',
  },
  {
    key: 'newExhibition',
    label: 'New exhibitions from curators I follow',
    description: 'Notify me when a curator I follow publishes a new public exhibition.',
  },
  {
    key: 'privateInvite',
    label: 'Private exhibition invitations',
    description: 'Notify me when a curator invites me to a private exhibition.',
  },
];

export function NotificationPreferencesForm({ user, onSaved }) {
  const [prefs, setPrefs] = useState(() => mergeSettings(user?.settings).notifications);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setPrefs(mergeSettings(user?.settings).notifications);
  }, [user?.settings]);

  function toggle(key, value) {
    setPrefs((old) => ({ ...old, [key]: value }));
    setSaved(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      const updated = await updateSettings({ notifications: prefs });
      onSaved(updated);
      setSaved(true);
    } catch (err) {
      setError(getApiError(err, 'Could not save notification preferences.').message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {NOTIFICATION_ROWS.map((row) => (
        <ToggleRow
          key={row.key}
          label={row.label}
          description={row.description}
          checked={prefs[row.key]}
          onChange={(v) => toggle(row.key, v)}
        />
      ))}
      <ErrorMessage message={error} className="mt-3" />
      <div className="flex flex-wrap items-center gap-3 pt-2">
        <Button type="submit" loading={saving}>
          Save notification preferences
        </Button>
        {saved && (
          <p role="status" className="text-sm text-olive">
            Notification preferences saved.
          </p>
        )}
      </div>
    </form>
  );
}

export function DeactivateAccount({ onDeactivated }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  function close() {
    if (busy) return;
    setOpen(false);
    setPassword('');
    setError('');
    setFieldError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!password) {
      setFieldError('Enter your password to deactivate your account.');
      return;
    }
    setBusy(true);
    setError('');
    setFieldError('');
    try {
      await deactivateAccount({ password });
      onDeactivated();
    } catch (err) {
      const apiErr = getApiError(err);
      if (apiErr.fieldErrors?.password) setFieldError(apiErr.fieldErrors.password);
      else setError(apiErr.message);
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-ink/15 bg-sand/35 p-4">
        <div className="max-w-xl">
          <h3 className="font-serif text-lg text-ink">Deactivate account temporarily</h3>
          <p className="mt-1 text-sm text-ink-soft">
            Hides your profile, exhibitions, and collections from other visitors without deleting
            your data. You can reactivate anytime simply by signing back in.
          </p>
        </div>
        <Button variant="secondary" onClick={() => setOpen(true)}>
          Deactivate account
        </Button>
      </div>

      <Modal open={open} onClose={close} title="Deactivate your account?">
        <form onSubmit={handleSubmit} noValidate>
          <p className="text-sm text-ink-soft">
            Your profile, public exhibitions, and public collections will be hidden until you log
            back in. Nothing will be permanently deleted.
          </p>
          <Input
            className="mt-5"
            ref={inputRef}
            label="Your password"
            name="deactivate-password"
            type="password"
            autoComplete="current-password"
            value={password}
            error={fieldError}
            onChange={(e) => {
              setPassword(e.target.value);
              setFieldError('');
              setError('');
            }}
          />
          <ErrorMessage message={error} className="mt-4" />
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button variant="secondary" onClick={close} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              Deactivate account
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
