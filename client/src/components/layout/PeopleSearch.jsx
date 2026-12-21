// Instagram-style live people/curator search bar & dropdown for the Navbar (desktop & mobile).
// Features: live debounced search (@username or bio), recent searches (localStorage), suggested
// curators when empty, inline Follow/Following pill toggle, and full keyboard navigation.
import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { followCurator, searchCurators, unfollowCurator } from '../../api/curators.js';
import { useAuth } from '../../hooks/useAuth.js';
import { curatorPath } from '../../utils/paths.js';
import Avatar from '../ui/Avatar.jsx';

const RECENT_KEY = 'vernissage:recentPeopleSearches';
const MAX_RECENT = 5;

function SearchIcon({ className = 'size-4' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </svg>
  );
}

function CloseIcon({ className = 'size-3.5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

function loadRecent() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const parsed = JSON.parse(window.localStorage.getItem(RECENT_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.username === 'string' && item.username.trim())
      .slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

function saveRecent(list) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, MAX_RECENT)));
  } catch {
    // Ignore private mode / quota errors
  }
}

function formatMeta(person) {
  const parts = [];
  if (typeof person.followersCount === 'number' && person.followersCount > 0) {
    parts.push(`${person.followersCount} ${person.followersCount === 1 ? 'follower' : 'followers'}`);
  }
  if (typeof person.exhibitionsCount === 'number' && person.exhibitionsCount > 0) {
    parts.push(
      `${person.exhibitionsCount} ${person.exhibitionsCount === 1 ? 'exhibition' : 'exhibitions'}`
    );
  }
  if (parts.length > 0) return parts.join(' · ');
  if (person.bio) return person.bio;
  return 'Art Curator';
}

export default function PeopleSearch({
  overHero = false,
  variant = 'desktop',
  onSelectPerson,
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const listboxId = useId();
  const rootRef = useRef(null);
  const inputRef = useRef(null);

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [suggested, setSuggested] = useState([]);
  const [recent, setRecent] = useState(() => loadRecent());
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [followBusy, setFollowBusy] = useState({});

  const trimmed = query.trim();
  const hasQuery = trimmed.length > 0;

  // Close dropdown on outside click
  useEffect(() => {
    if (!open) return undefined;
    function onPointerDown(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  // Fetch live matches (or suggested curators when focused with empty query)
  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    const delay = hasQuery ? 180 : 0;

    setLoading(true);
    const timer = setTimeout(() => {
      searchCurators(trimmed, { limit: hasQuery ? 8 : 5, signal: controller.signal })
        .then((items) => {
          if (controller.signal.aborted) return;
          if (hasQuery) {
            setResults(items);
          } else {
            setSuggested(items);
          }
          setActiveIndex(items.length > 0 ? 0 : -1);
        })
        .catch(() => {
          if (!controller.signal.aborted && hasQuery) {
            setResults([]);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, delay);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, trimmed, hasQuery]);

  // Flat list of navigable entries for ArrowUp / ArrowDown / Enter
  const displayedRecent = hasQuery ? [] : recent;
  const recentUsernames = new Set(displayedRecent.map((r) => r.username.toLowerCase()));
  const displayedSuggested = hasQuery
    ? []
    : suggested.filter((s) => !recentUsernames.has(s.username.toLowerCase()));
  const navigableItems = hasQuery
    ? results
    : [...displayedRecent, ...displayedSuggested];

  function recordRecent(person) {
    const entry = {
      username: person.username,
      avatarUrl: person.avatarUrl || null,
      bio: person.bio || '',
    };
    setRecent((prev) => {
      const next = [
        entry,
        ...prev.filter((p) => p.username.toLowerCase() !== entry.username.toLowerCase()),
      ].slice(0, MAX_RECENT);
      saveRecent(next);
      return next;
    });
  }

  function removeRecent(username, event) {
    event.preventDefault();
    event.stopPropagation();
    setRecent((prev) => {
      const next = prev.filter((p) => p.username.toLowerCase() !== username.toLowerCase());
      saveRecent(next);
      return next;
    });
  }

  function clearAllRecent() {
    setRecent([]);
    saveRecent([]);
  }

  function openProfile(person) {
    recordRecent(person);
    setOpen(false);
    setQuery('');
    setActiveIndex(-1);
    onSelectPerson?.(person);
    navigate(curatorPath(person.username));
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (activeIndex >= 0 && navigableItems[activeIndex]) {
      openProfile(navigableItems[activeIndex]);
      return;
    }
    if (navigableItems.length > 0) {
      openProfile(navigableItems[0]);
      return;
    }
    const cleaned = trimmed.replace(/^@+/, '');
    if (cleaned) {
      openProfile({ username: cleaned });
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (!open || navigableItems.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((idx) => (idx + 1) % navigableItems.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((idx) => (idx <= 0 ? navigableItems.length - 1 : idx - 1));
    }
  }

  async function handleToggleFollow(person, event) {
    event.preventDefault();
    event.stopPropagation();
    if (!user || person.isSelf || followBusy[person.username]) return;

    const currentlyFollowing = Boolean(person.isFollowing);
    setFollowBusy((prev) => ({ ...prev, [person.username]: true }));

    const applyUpdate = (list) =>
      list.map((item) =>
        item.username === person.username
          ? {
              ...item,
              isFollowing: !currentlyFollowing,
              followersCount: Math.max(
                0,
                (item.followersCount ?? 0) + (currentlyFollowing ? -1 : 1)
              ),
            }
          : item
      );

    setResults(applyUpdate);
    setSuggested(applyUpdate);

    try {
      const res = currentlyFollowing
        ? await unfollowCurator(person.username)
        : await followCurator(person.username);
      const syncServer = (list) =>
        list.map((item) =>
          item.username === person.username
            ? {
                ...item,
                isFollowing: Boolean(res.following),
                followersCount: res.followersCount ?? item.followersCount,
              }
            : item
        );
      setResults(syncServer);
      setSuggested(syncServer);
    } catch {
      // Revert optimistic update on error
      const revert = (list) =>
        list.map((item) =>
          item.username === person.username
            ? {
                ...item,
                isFollowing: currentlyFollowing,
                followersCount: person.followersCount,
              }
            : item
        );
      setResults(revert);
      setSuggested(revert);
    } finally {
      setFollowBusy((prev) => ({ ...prev, [person.username]: false }));
    }
  }

  const isMobile = variant === 'mobile';

  function renderRow(person, flatIdx, { removable = false } = {}) {
    const highlighted = flatIdx === activeIndex;
    const canFollow =
      Boolean(user) &&
      !person.isSelf &&
      person.allowFollows !== false &&
      typeof person.isFollowing === 'boolean';

    return (
      <li key={`${removable ? 'recent' : 'res'}-${person.username}`} role="option" aria-selected={highlighted}>
        <div
          onMouseEnter={() => setActiveIndex(flatIdx)}
          onClick={() => openProfile(person)}
          className={`flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 transition-colors ${
            highlighted ? 'bg-sand/75' : 'hover:bg-sand/55'
          }`}
        >
          <Avatar username={person.username} avatarUrl={person.avatarUrl} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-sm font-semibold text-ink">@{person.username}</p>
              {person.isSelf && (
                <span className="rounded-full bg-sand px-1.5 py-0.5 text-[10px] font-medium text-ink-soft">
                  You
                </span>
              )}
            </div>
            <p className="truncate text-xs text-ink-soft">{formatMeta(person)}</p>
          </div>

          {canFollow && (
            <button
              type="button"
              disabled={Boolean(followBusy[person.username])}
              onClick={(e) => handleToggleFollow(person, e)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                person.isFollowing
                  ? 'border border-ink/20 bg-ivory text-ink-soft hover:border-ink/40 hover:text-ink'
                  : 'bg-ink text-ivory hover:bg-ink-soft'
              }`}
            >
              {person.isFollowing ? 'Following' : 'Follow'}
            </button>
          )}

          {removable && (
            <button
              type="button"
              aria-label={`Remove ${person.username} from recent searches`}
              onClick={(e) => removeRecent(person.username, e)}
              className="shrink-0 rounded-full p-1 text-ink-soft/75 transition-colors hover:bg-ink/10 hover:text-ink"
            >
              <CloseIcon className="size-3.5" />
            </button>
          )}
        </div>
      </li>
    );
  }

  return (
    <div ref={rootRef} className={isMobile ? 'relative pt-3 pb-2' : 'relative'}>
      <form role="search" onSubmit={handleSubmit} className="relative">
        <span
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 ${
            isMobile
              ? 'left-3 text-ink-soft'
              : `left-2.5 ${overHero ? 'text-ivory/70' : 'text-ink-soft'}`
          }`}
        >
          <SearchIcon className={isMobile ? 'size-4' : 'size-3.5'} />
        </span>

        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-label="Search people"
          autoComplete="off"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search people…"
          maxLength={60}
          className={
            isMobile
              ? 'w-full rounded-lg border border-ink/15 bg-sand/40 py-2 pr-8 pl-9 text-sm text-ink placeholder:text-ink-soft/70 focus:border-antique-gold focus:outline-none'
              : `w-44 border-b bg-transparent py-1 pr-6 pl-8 text-sm transition-all focus:w-60 focus:outline-none ${
                  overHero
                    ? 'border-ivory/35 text-ivory placeholder:text-ivory/65 focus:border-ivory'
                    : 'border-ink/20 text-ink placeholder:text-ink-soft/65 focus:border-antique-gold'
                }`
          }
        />

        {hasQuery && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery('');
              setResults([]);
              inputRef.current?.focus();
            }}
            className={`absolute top-1/2 -translate-y-1/2 rounded-full p-0.5 transition-colors ${
              isMobile
                ? 'right-2.5 text-ink-soft hover:bg-ink/10 hover:text-ink'
                : `right-1 ${
                    overHero
                      ? 'text-ivory/75 hover:bg-ivory/15 hover:text-ivory'
                      : 'text-ink-soft hover:bg-ink/10 hover:text-ink'
                  }`
            }`}
          >
            <CloseIcon className="size-3.5" />
          </button>
        )}
      </form>

      {/* Instagram-style Live People Search Dropdown */}
      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="People search results"
          className={`z-50 overflow-hidden rounded-2xl border border-ink/12 bg-ivory/98 text-ink shadow-xl shadow-ink/15 backdrop-blur-md ${
            isMobile
              ? 'mt-2 w-full'
              : 'absolute right-0 mt-3 w-80'
          }`}
        >
          {hasQuery ? (
            <div className="max-h-80 overflow-y-auto p-2">
              {loading && results.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-6 text-xs text-ink-soft">
                  <span className="size-3.5 animate-spin rounded-full border-2 border-ink/20 border-t-ink" />
                  <span>Searching curators…</span>
                </div>
              ) : results.length > 0 ? (
                <ul>{results.map((person, idx) => renderRow(person, idx))}</ul>
              ) : (
                <div className="px-3 py-6 text-center">
                  <p className="text-sm font-medium text-ink">No people found</p>
                  <p className="mt-0.5 text-xs text-ink-soft">
                    No curators matching “{trimmed}”
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="max-h-88 overflow-y-auto p-2">
              {displayedRecent.length > 0 && (
                <div>
                  <div className="flex items-center justify-between px-2.5 pt-1 pb-1.5">
                    <span className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft uppercase">
                      Recent
                    </span>
                    <button
                      type="button"
                      onClick={clearAllRecent}
                      className="text-xs font-medium text-slate-blue transition-colors hover:text-ink"
                    >
                      Clear all
                    </button>
                  </div>
                  <ul>
                    {displayedRecent.map((person, idx) =>
                      renderRow(person, idx, { removable: true })
                    )}
                  </ul>
                </div>
              )}

              {displayedRecent.length > 0 && displayedSuggested.length > 0 && (
                <div className="my-2 border-t border-ink/10" />
              )}

              {displayedSuggested.length > 0 ? (
                <div>
                  <p className="px-2.5 pt-1 pb-1.5 text-[11px] font-semibold tracking-[0.14em] text-ink-soft uppercase">
                    Suggested curators
                  </p>
                  <ul>
                    {displayedSuggested.map((person, idx) =>
                      renderRow(person, displayedRecent.length + idx)
                    )}
                  </ul>
                </div>
              ) : (
                !loading &&
                displayedRecent.length === 0 && (
                  <p className="px-3 py-6 text-center text-xs text-ink-soft">
                    Type a @username to find curators and follow them.
                  </p>
                )
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
