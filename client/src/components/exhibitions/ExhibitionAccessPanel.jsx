// Access & sharing controls for Unlisted (secret invite link) and Private (invited users) exhibitions.
// Used both inside the Exhibition Editor and in the owner's "Share & Access" panel on ExhibitionPage.
import { useState } from 'react';
import {
  generateInviteLink,
  inviteUserToExhibition,
  removeInvitedUser,
  revokeInviteLink,
} from '../../api/exhibitions.js';
import { getApiError } from '../../api/http.js';
import Avatar from '../ui/Avatar.jsx';
import Button from '../ui/Button.jsx';
import ErrorMessage from '../ui/ErrorMessage.jsx';

export function buildInviteUrl(exhibitionId, inviteToken) {
  if (!exhibitionId || !inviteToken) return '';
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/exhibitions/${exhibitionId}?invite=${encodeURIComponent(inviteToken)}`;
}

export default function ExhibitionAccessPanel({
  exhibitionId,
  visibility = 'public',
  status = 'draft',
  title = '',
  inviteToken = null,
  invitedUsers = [],
  onInviteTokenChange,
  onInvitedUsersChange,
  compact = false,
}) {
  const [identifier, setIdentifier] = useState('');
  const [busy, setBusy] = useState(null); // 'generate' | 'revoke' | 'invite' | `remove:${id}`
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  if (visibility === 'public') return null;

  const isSaved = Boolean(exhibitionId);
  const inviteUrl = buildInviteUrl(exhibitionId, inviteToken);
  const canShareNative = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  async function handleCopy() {
    if (!inviteUrl) return;
    setError('');
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setNotice('Invite link copied to clipboard.');
    } catch {
      setError('Could not copy automatically. Select the link above and copy it manually.');
    }
  }

  async function handleShare() {
    if (!inviteUrl) return;
    if (!canShareNative) {
      await handleCopy();
      return;
    }
    setError('');
    try {
      await navigator.share({
        title: title || 'Vernissage exhibition',
        text: 'You are invited to visit a private exhibition on Vernissage.',
        url: inviteUrl,
      });
    } catch (err) {
      if (err?.name !== 'AbortError') {
        await handleCopy();
      }
    }
  }

  async function handleGenerateLink() {
    if (!isSaved) return;
    setBusy('generate');
    setError('');
    setNotice('');
    try {
      const result = await generateInviteLink(exhibitionId);
      onInviteTokenChange?.(result.inviteToken);
      setNotice(
        inviteToken
          ? 'New invite link generated. The previous link no longer works.'
          : 'Invite link created.'
      );
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setBusy(null);
    }
  }

  async function handleRevokeLink() {
    if (!isSaved) return;
    setBusy('revoke');
    setError('');
    setNotice('');
    try {
      await revokeInviteLink(exhibitionId);
      onInviteTokenChange?.(null);
      setNotice('Invite link revoked. Visitors using the old link can no longer open this room.');
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setBusy(null);
    }
  }

  async function handleInviteSubmit(event) {
    event.preventDefault();
    const trimmed = identifier.trim();
    if (!isSaved || !trimmed) return;
    setBusy('invite');
    setError('');
    setNotice('');
    try {
      const result = await inviteUserToExhibition(exhibitionId, trimmed);
      onInvitedUsersChange?.(result.invitedUsers);
      setIdentifier('');
      setNotice(`Invited ${trimmed}.`);
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setBusy(null);
    }
  }

  async function handleRemoveUser(userId, username) {
    if (!isSaved) return;
    setBusy(`remove:${userId}`);
    setError('');
    setNotice('');
    try {
      const result = await removeInvitedUser(exhibitionId, userId);
      onInvitedUsersChange?.(result.invitedUsers);
      setNotice(`Removed ${username}'s access.`);
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      aria-labelledby="exhibition-access-heading"
      className={
        compact
          ? 'space-y-4'
          : 'mt-6 rounded-xl border border-ink/15 bg-ivory/85 p-5 shadow-xs backdrop-blur-xs'
      }
    >
      <div>
        <p className="text-[11px] font-medium tracking-[0.22em] text-ink-soft uppercase">
          Access &amp; Privacy
        </p>
        <h3 id="exhibition-access-heading" className="mt-1 font-serif text-xl text-ink">
          {visibility === 'unlisted' ? 'Secret invite link' : 'Invited visitors'}
        </h3>
        <p className="mt-1 text-sm text-ink-soft">
          {visibility === 'unlisted'
            ? 'This exhibition is hidden from Explore. Anyone with the link below can visit once it is published.'
            : 'This exhibition is hidden from Explore. Only you and the people listed below can open it once published.'}
        </p>
        {status !== 'published' && (
          <p className="mt-1.5 text-xs text-ink-soft">
            Note: Guests will only be able to enter after you publish the exhibition.
          </p>
        )}
      </div>

      {!isSaved ? (
        <p className="rounded-lg border border-ink/15 bg-sand/40 px-4 py-3 text-sm text-ink-soft">
          Save this exhibition as a draft first to{' '}
          {visibility === 'unlisted'
            ? 'generate and manage its invite link.'
            : 'invite specific visitors.'}
        </p>
      ) : visibility === 'unlisted' ? (
        <div className="space-y-3">
          {inviteToken ? (
            <>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="text"
                  readOnly
                  value={inviteUrl}
                  aria-label="Secret invite link"
                  onFocus={(e) => e.target.select()}
                  className="min-w-0 flex-1 rounded-lg border border-ink/20 bg-cream px-3 py-2 font-mono text-xs text-ink focus:border-brass focus:outline-2 focus:outline-brass"
                />
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={handleCopy} disabled={Boolean(busy)}>
                    Copy link
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleShare}
                    disabled={Boolean(busy)}
                  >
                    Share
                  </Button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleGenerateLink}
                  loading={busy === 'generate'}
                  disabled={Boolean(busy)}
                >
                  Regenerate link
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={handleRevokeLink}
                  loading={busy === 'revoke'}
                  disabled={Boolean(busy)}
                >
                  Revoke link
                </Button>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ink/15 bg-sand/40 px-4 py-3">
              <p className="text-sm text-ink-soft">
                No active invite link. Only you can view this exhibition until you create one.
              </p>
              <Button
                size="sm"
                onClick={handleGenerateLink}
                loading={busy === 'generate'}
                disabled={Boolean(busy)}
              >
                Create invite link
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <form onSubmit={handleInviteSubmit} className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="invite-identifier" className="sr-only">
              Username or email
            </label>
            <input
              id="invite-identifier"
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Username or email address"
              className="min-w-0 flex-1 rounded-lg border border-ink/20 bg-cream px-3 py-2 text-sm text-ink placeholder:text-ink-soft/60 focus:border-brass focus:outline-2 focus:outline-brass"
            />
            <Button
              type="submit"
              size="sm"
              loading={busy === 'invite'}
              disabled={Boolean(busy) || identifier.trim().length < 2}
            >
              Send invite
            </Button>
          </form>

          {invitedUsers.length === 0 ? (
            <p className="text-sm text-ink-soft">No one has been invited yet.</p>
          ) : (
            <ul className="divide-y divide-ink/10 rounded-lg border border-ink/15 bg-cream/70">
              {invitedUsers.map((person) => (
                <li
                  key={person._id}
                  className="flex items-center justify-between gap-3 px-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar
                      username={person.username}
                      avatarUrl={person.avatarUrl}
                      size="sm"
                    />
                    <span className="truncate text-sm font-medium text-ink">
                      {person.username}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveUser(person._id, person.username)}
                    loading={busy === `remove:${person._id}`}
                    disabled={Boolean(busy)}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {notice && (
        <p role="status" className="mt-3 text-xs text-olive">
          {notice}
        </p>
      )}
      <ErrorMessage message={error} className="mt-3" />
    </section>
  );
}
