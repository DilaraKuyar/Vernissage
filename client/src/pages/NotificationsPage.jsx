// Full Notifications page (/notifications): filter all/unread, mark read, mark all read, dismiss.
import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  deleteNotification,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notifications.js';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import ErrorMessage from '../components/ui/ErrorMessage.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useFetch } from '../hooks/useFetch.js';
import { formatDate } from '../utils/format.js';

export default function NotificationsPage() {
  useDocumentTitle('Notifications');
  const navigate = useNavigate();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [version, setVersion] = useState(0);

  const { data, loading, error, reload } = useFetch(
    ({ signal }) => listNotifications({ limit: 60, unreadOnly }, { signal }),
    [unreadOnly, version]
  );

  const items = data?.items ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  async function handleOpen(item) {
    if (!item.read) {
      await markNotificationRead(item._id).catch(() => {});
    }
    navigate(item.link || '/');
  }

  async function handleMarkRead(id) {
    await markNotificationRead(id).catch(() => {});
    setVersion((v) => v + 1);
  }

  async function handleMarkAllRead() {
    await markAllNotificationsRead().catch(() => {});
    setVersion((v) => v + 1);
  }

  async function handleDismiss(id) {
    await deleteNotification(id).catch(() => {});
    setVersion((v) => v + 1);
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/10 pb-6">
        <div>
          <p className="text-xs font-medium tracking-[0.26em] text-antique-gold uppercase">
            Updates
          </p>
          <h1 className="mt-2 font-serif text-4xl text-ink">Notifications</h1>
          <p className="mt-1.5 text-sm text-ink-soft">
            Follows, comments, likes, new exhibitions from curators you follow, and private
            invitations.
          </p>
        </div>
        {unreadCount > 0 && (
          <Button variant="secondary" size="sm" onClick={handleMarkAllRead}>
            Mark all as read
          </Button>
        )}
      </header>

      <div className="mt-6 flex gap-2">
        <button
          type="button"
          onClick={() => setUnreadOnly(false)}
          className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
            !unreadOnly
              ? 'bg-ink text-ivory'
              : 'border border-ink/15 bg-ivory/80 text-ink-soft hover:text-ink'
          }`}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => setUnreadOnly(true)}
          className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
            unreadOnly
              ? 'bg-ink text-ivory'
              : 'border border-ink/15 bg-ivory/80 text-ink-soft hover:text-ink'
          }`}
        >
          Unread ({unreadCount})
        </button>
      </div>

      <div className="mt-6">
        {error ? (
          <ErrorMessage message={error} onRetry={reload} />
        ) : loading && !data ? (
          <div className="py-12">
            <Spinner label="Loading notifications…" />
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-ink/20 bg-ivory/80 px-6 py-14 text-center">
            <p className="font-serif text-2xl text-ink">
              {unreadOnly ? 'You are all caught up' : 'No notifications yet'}
            </p>
            <p className="mt-2 text-sm text-ink-soft">
              {unreadOnly
                ? 'There are no unread notifications.'
                : 'When someone follows you, likes or comments on your work, or invites you to a private room, it will appear here.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-ink/10 overflow-hidden rounded-2xl border border-ink/10 bg-ivory/92 shadow-xs">
            {items.map((item) => (
              <li
                key={item._id}
                className={`flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${
                  item.read ? '' : 'bg-sand/35'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleOpen(item)}
                  className="flex min-w-0 flex-1 items-start gap-3.5 text-left hover:opacity-85"
                >
                  <Avatar
                    username={item.actor?.username ?? '?'}
                    avatarUrl={item.actor?.avatarUrl}
                    size="md"
                    className="shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink">{item.text}</p>
                    {item.excerpt && (
                      <p className="mt-1 line-clamp-2 text-xs text-ink-soft">“{item.excerpt}”</p>
                    )}
                    <p className="mt-1 text-xs text-ink-soft">{formatDate(item.createdAt)}</p>
                  </div>
                </button>
                <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                  {!item.read && (
                    <Button variant="ghost" size="sm" onClick={() => handleMarkRead(item._id)}>
                      Mark read
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => handleDismiss(item._id)}>
                    Dismiss
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
