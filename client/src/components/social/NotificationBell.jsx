// Minimalist notification bell + dropdown menu in the top bar for logged-in users.
// Shows unread count, recent notifications with direct links, and a "Mark all read" action.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../api/notifications.js';
import { isCanceled } from '../../api/http.js';
import { formatDate } from '../../utils/format.js';
import Avatar from '../ui/Avatar.jsx';

function BellIcon({ className = 'size-4.5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 1 0-12 0v3.2c0 .5-.2 1-.6 1.4L4 17h5" />
      <path d="M9.5 17a2.5 2.5 0 0 0 5 0" />
    </svg>
  );
}

export default function NotificationBell({ overHero = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const menuId = useId();
  const ref = useRef(null);

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const fetchNotifications = useCallback(async (signal) => {
    try {
      const data = await listNotifications({ limit: 12 }, { signal });
      setItems(data.items ?? []);
      setUnreadCount(data.unreadCount ?? 0);
    } catch (err) {
      if (!isCanceled(err)) {
        // Silently ignore transient network blips for background bell polling
      }
    }
  }, []);

  // Load on mount and refresh gently every 60s while tab is visible
  useEffect(() => {
    const controller = new AbortController();
    fetchNotifications(controller.signal);

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchNotifications();
      }
    }, 60_000);

    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [fetchNotifications]);

  // Close on route change
  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.search]);

  // Close on Escape or outside click
  useEffect(() => {
    if (!open) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    function onPointerDown(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  async function handleToggleOpen() {
    const next = !open;
    setOpen(next);
    if (next) {
      setLoading(true);
      await fetchNotifications();
      setLoading(false);
    }
  }

  async function handleOpenItem(item) {
    setOpen(false);
    if (!item.read) {
      setItems((prev) => prev.map((n) => (n._id === item._id ? { ...n, read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
      markNotificationRead(item._id).catch(() => {});
    }
    navigate(item.link || '/');
  }

  async function handleMarkAllRead() {
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    markAllNotificationsRead().catch(() => {});
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={handleToggleOpen}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={
          unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'
        }
        className={`relative inline-flex size-9 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-antique-gold ${
          overHero
            ? 'text-ivory/85 hover:bg-ivory/15 hover:text-ivory'
            : 'text-ink-soft hover:bg-sand/70 hover:text-ink'
        }`}
      >
        <BellIcon />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full bg-terracotta px-1 text-[10px] leading-4 font-semibold text-ivory"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 mt-3 w-88 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-ink/12 bg-ivory/98 text-ink shadow-xl shadow-ink/15 backdrop-blur-md"
        >
          <div className="flex items-center justify-between border-b border-ink/10 px-4 py-3">
            <h2 className="font-serif text-base font-medium text-ink">Notifications</h2>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-xs font-medium text-ink-soft underline-offset-2 hover:text-ink hover:underline"
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {loading && items.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-ink-soft">Loading…</p>
            ) : items.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-ink-soft">
                No notifications yet.
              </p>
            ) : (
              <ul className="divide-y divide-ink/10">
                {items.map((item) => (
                  <li key={item._id}>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleOpenItem(item)}
                      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-sand/55 ${
                        item.read ? '' : 'bg-sand/30'
                      }`}
                    >
                      <Avatar
                        username={item.actor?.username ?? '?'}
                        avatarUrl={item.actor?.avatarUrl}
                        size="sm"
                        className="mt-0.5 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm leading-snug text-ink">{item.text}</p>
                        {item.excerpt && (
                          <p className="mt-1 line-clamp-1 text-xs text-ink-soft">
                            “{item.excerpt}”
                          </p>
                        )}
                        <p className="mt-1 text-[11px] text-ink-soft">
                          {formatDate(item.createdAt)}
                        </p>
                      </div>
                      {!item.read && (
                        <span
                          aria-label="Unread"
                          className="mt-2 size-2 shrink-0 rounded-full bg-terracotta"
                        />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-ink/10 bg-sand/25 px-4 py-2.5 text-center">
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-ink underline-offset-2 hover:text-antique-gold hover:underline"
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
