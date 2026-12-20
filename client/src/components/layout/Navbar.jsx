// Slim, flat editorial top bar: pure serif Vernissage wordmark (no sparkle/icons), clean text
// navigation links with Antique Gold underline active state, quick exhibition search, and avatar
// account dropdown card (plus mobile drawer and Gallery Guide modal).
import { startTransition, useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { useAccessibility } from '../../context/AccessibilityContext.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { curatorPath } from '../../utils/paths.js';
import AccessibilityModal from '../ui/AccessibilityModal.jsx';
import Avatar from '../ui/Avatar.jsx';
import Modal from '../ui/Modal.jsx';
import NotificationBell from '../social/NotificationBell.jsx';

function MenuIcon({ open }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    >
      {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
    </svg>
  );
}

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

function ChevronIcon({ rotated = false }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`size-3.5 transition-transform duration-200 ${rotated ? 'rotate-180' : ''}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function mobileLinkClass({ isActive }) {
  return (
    'block rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ' +
    'focus-visible:outline-2 focus-visible:outline-antique-gold ' +
    (isActive ? 'bg-sand/80 text-ink' : 'text-ink-soft hover:bg-sand/50 hover:text-ink')
  );
}

export default function Navbar() {
  const { user, loading, logout } = useAuth();
  const { hasActiveSettings } = useAccessibility();
  const location = useLocation();
  const navigate = useNavigate();
  const menuId = useId();
  const profileMenuId = useId();
  const profileRef = useRef(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [a11yOpen, setA11yOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [scrolled, setScrolled] = useState(false);

  const isHome = location.pathname === '/';
  const overHero = isHome && !scrolled;
  const isAdmin = user?.role === 'admin';

  // Close menus on route change
  useEffect(() => {
    setMenuOpen(false);
    setProfileOpen(false);
  }, [location.pathname, location.search]);

  // Smooth transition from sunlit hero bar into warm Ivory bar on scroll
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Esc closes either menu; clicking outside closes the profile dropdown
  useEffect(() => {
    if (!menuOpen && !profileOpen) return undefined;
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        setProfileOpen(false);
      }
    }
    function handlePointerDown(event) {
      if (profileOpen && profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [menuOpen, profileOpen]);

  function handleLogout() {
    startTransition(() => {
      setMenuOpen(false);
      setProfileOpen(false);
      navigate('/');
      logout();
    });
  }

  function handleQuickSearch(event) {
    event.preventDefault();
    const trimmed = quickQuery.trim();
    setMenuOpen(false);
    navigate(trimmed ? `/explore?q=${encodeURIComponent(trimmed)}` : '/explore');
  }

  function desktopLinkClass({ isActive }) {
    const base =
      'rounded-sm text-sm font-medium whitespace-nowrap transition-colors ' +
      'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-antique-gold ';
    if (overHero) {
      return (
        base +
        (isActive
          ? 'text-ivory underline decoration-ivory decoration-1 underline-offset-8'
          : 'text-ivory/80 hover:text-ivory')
      );
    }
    return (
      base +
      (isActive
        ? 'text-ink underline decoration-antique-gold decoration-2 underline-offset-8'
        : 'text-ink-soft hover:text-ink')
    );
  }

  const navLinks = [
    { to: '/', label: 'Home', end: true },
    { to: '/explore', label: 'Explore' },
    ...(user ? [{ to: '/feed', label: 'Feed' }] : []),
    { to: '/collection', label: 'Collection' },
    { to: '/exhibitions/new', label: 'Create' },
  ];

  const headerSurface = overHero
    ? 'border-ivory/20 bg-[#66594c]/22 text-ivory'
    : 'border-ink/10 bg-ivory/90 text-ink';

  return (
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur-md transition-colors duration-300 ${headerSurface}`}
    >
      <nav
        aria-label="Main"
        className="mx-auto flex h-15 max-w-7xl items-center gap-6 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] sm:px-6 lg:px-8"
      >
        {/* Pure serif wordmark — no sparkle icon */}
        <Link
          to="/"
          className={`rounded-sm font-serif text-2xl font-medium tracking-tight transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-antique-gold ${
            overHero ? 'text-ivory' : 'text-ink'
          }`}
        >
          Vernissage
        </Link>

        {/* Clean text navigation links — no icons */}
        <ul className="hidden items-center gap-7 lg:ml-6 lg:flex">
          {navLinks.map((link) => (
            <li key={link.to}>
              <NavLink to={link.to} end={link.end} className={desktopLinkClass}>
                {link.label}
              </NavLink>
            </li>
          ))}
        </ul>

        {/* Right: slim search + account */}
        <div className="ml-auto hidden items-center gap-4 lg:flex">
          <form role="search" onSubmit={handleQuickSearch} className="relative">
            <span
              className={`pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 ${
                overHero ? 'text-ivory/70' : 'text-ink-soft'
              }`}
            >
              <SearchIcon className="size-3.5" />
            </span>
            <input
              type="search"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Search exhibitions…"
              aria-label="Search exhibitions"
              maxLength={100}
              className={`w-44 border-b bg-transparent py-1 pr-2 pl-8 text-sm transition-all focus:w-56 focus:outline-none ${
                overHero
                  ? 'border-ivory/35 text-ivory placeholder:text-ivory/65 focus:border-ivory'
                  : 'border-ink/20 text-ink placeholder:text-ink-soft/65 focus:border-antique-gold'
              }`}
            />
          </form>

          <button
            type="button"
            onClick={() => setA11yOpen(true)}
            className={`inline-flex items-center gap-1.5 rounded-sm text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-antique-gold ${
              overHero ? 'text-ivory/85 hover:text-ivory' : 'text-ink-soft hover:text-ink'
            }`}
          >
            <span>Accessibility</span>
            {hasActiveSettings && (
              <span
                aria-label="Active"
                className="size-1.5 rounded-full bg-antique-gold"
              />
            )}
          </button>

          <span
            className={`h-4 w-px ${overHero ? 'bg-ivory/25' : 'bg-ink/15'}`}
            aria-hidden="true"
          />

          {loading ? (
            <span
              aria-hidden="true"
              className={`size-8 animate-pulse rounded-full ${
                overHero ? 'bg-ivory/20' : 'bg-sand'
              }`}
            />
          ) : user ? (
            <div className="flex items-center gap-2">
              <NotificationBell overHero={overHero} />
              <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={profileOpen}
                aria-controls={profileMenuId}
                aria-label={`Account menu for ${user.username}`}
                className={`inline-flex items-center gap-2 rounded-full py-0.5 pr-1.5 pl-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-antique-gold ${
                  overHero ? 'text-ivory/90 hover:text-ivory' : 'text-ink-soft hover:text-ink'
                }`}
              >
                <Avatar username={user.username} avatarUrl={user.avatarUrl} size="sm" />
                <ChevronIcon rotated={profileOpen} />
              </button>

              {profileOpen && (
                <div
                  id={profileMenuId}
                  role="menu"
                  className="absolute right-0 mt-3 w-56 overflow-hidden rounded-2xl border border-ink/12 bg-ivory/98 p-2 text-ink shadow-xl shadow-ink/15 backdrop-blur-md"
                >
                  <Link
                    to={curatorPath(user.username)}
                    role="menuitem"
                    className="flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-sand/60"
                  >
                    <Avatar username={user.username} avatarUrl={user.avatarUrl} size="md" />
                    <div className="min-w-0">
                      <p className="truncate font-serif text-base font-medium text-ink">
                        {user.username}
                      </p>
                      <p className="text-xs text-ink-soft">
                        {isAdmin ? 'Administrator' : 'Art Curator'}
                      </p>
                    </div>
                  </Link>

                  <div className="my-1.5 border-t border-ink/10" />

                  <div className="space-y-0.5">
                    <Link
                      to="/feed"
                      role="menuitem"
                      className="block rounded-lg px-3 py-2 text-sm text-ink transition-colors hover:bg-sand/60"
                    >
                      Activity Feed
                    </Link>
                    <Link
                      to="/feed?tab=following"
                      role="menuitem"
                      className="block rounded-lg px-3 py-2 text-sm text-ink transition-colors hover:bg-sand/60"
                    >
                      Following
                    </Link>
                    <Link
                      to="/me"
                      role="menuitem"
                      className="block rounded-lg px-3 py-2 text-sm text-ink transition-colors hover:bg-sand/60"
                    >
                      My Exhibitions
                    </Link>
                    <Link
                      to="/me?tab=publications"
                      role="menuitem"
                      className="block rounded-lg px-3 py-2 text-sm text-ink transition-colors hover:bg-sand/60"
                    >
                      Publications
                    </Link>
                    <Link
                      to="/collections"
                      role="menuitem"
                      className="block rounded-lg px-3 py-2 text-sm text-ink transition-colors hover:bg-sand/60"
                    >
                      My Collections
                    </Link>
                    <Link
                      to="/me?tab=liked"
                      role="menuitem"
                      className="block rounded-lg px-3 py-2 text-sm text-ink transition-colors hover:bg-sand/60"
                    >
                      Liked Exhibitions
                    </Link>
                    <Link
                      to="/profile"
                      role="menuitem"
                      className="block rounded-lg px-3 py-2 text-sm text-ink transition-colors hover:bg-sand/60"
                    >
                      Settings
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileOpen(false);
                        setHelpOpen(true);
                      }}
                      className="block w-full rounded-lg px-3 py-2 text-left text-sm text-ink transition-colors hover:bg-sand/60"
                    >
                      Help
                    </button>
                    {isAdmin && (
                      <Link
                        to="/admin"
                        role="menuitem"
                        className="block rounded-lg px-3 py-2 text-sm text-antique-gold transition-colors hover:bg-sand/60"
                      >
                        Admin Panel
                      </Link>
                    )}
                  </div>

                  <div className="my-1.5 border-t border-ink/10" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-terracotta transition-colors hover:bg-terracotta/10"
                  >
                    Log Out
                  </button>
                </div>
              )}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <Link
                to="/login"
                state={{ from: location }}
                className={`text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-antique-gold ${
                  overHero ? 'text-ivory/90 hover:text-ivory' : 'text-ink-soft hover:text-ink'
                }`}
              >
                Log in
              </Link>
              <Link
                to="/register"
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-antique-gold ${
                  overHero
                    ? 'bg-ivory text-ink hover:bg-sand'
                    : 'bg-ink text-ivory hover:bg-ink-soft'
                }`}
              >
                Sign up
              </Link>
            </div>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          className={`-mr-2 ml-auto inline-flex size-10 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-antique-gold lg:hidden ${
            overHero ? 'text-ivory hover:bg-ivory/15' : 'text-ink hover:bg-sand/70'
          }`}
          aria-expanded={menuOpen}
          aria-controls={menuId}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <MenuIcon open={menuOpen} />
        </button>
      </nav>

      {/* Mobile drawer */}
      {menuOpen && (
        <div
          id={menuId}
          className="border-t border-ink/10 bg-ivory/98 pr-[max(1rem,env(safe-area-inset-right))] pb-4 pl-[max(1rem,env(safe-area-inset-left))] text-ink backdrop-blur-md lg:hidden"
        >
          <form role="search" onSubmit={handleQuickSearch} className="relative pt-3 pb-2">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 pt-1 text-ink-soft">
              <SearchIcon className="size-4" />
            </span>
            <input
              type="search"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Search exhibitions…"
              aria-label="Search exhibitions"
              maxLength={100}
              className="w-full rounded-lg border border-ink/15 bg-sand/40 py-2 pr-3 pl-9 text-sm text-ink placeholder:text-ink-soft/70 focus:border-antique-gold focus:outline-none"
            />
          </form>

          <ul className="space-y-0.5 pt-1">
            {navLinks.map((link) => (
              <li key={link.to}>
                <NavLink to={link.to} end={link.end} className={mobileLinkClass}>
                  {link.label}
                </NavLink>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setA11yOpen(true);
                }}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium text-ink-soft hover:bg-sand/50 hover:text-ink"
              >
                <span>Display &amp; Accessibility</span>
                {hasActiveSettings && (
                  <span className="size-2 rounded-full bg-antique-gold" aria-hidden="true" />
                )}
              </button>
            </li>
          </ul>

          {!loading && (
            <div className="mt-3 border-t border-ink/10 pt-3">
              {user ? (
                <div className="space-y-0.5">
                  <div className="mb-2 flex items-center gap-3 px-2 py-1">
                    <Avatar username={user.username} avatarUrl={user.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate font-serif text-sm font-medium text-ink">
                        {user.username}
                      </p>
                      <p className="text-xs text-ink-soft">
                        {isAdmin ? 'Administrator' : 'Art Curator'}
                      </p>
                    </div>
                  </div>
                  <NavLink to="/feed" className={mobileLinkClass}>
                    Activity Feed
                  </NavLink>
                  <NavLink to="/notifications" className={mobileLinkClass}>
                    Notifications
                  </NavLink>
                  <NavLink to="/me" end className={mobileLinkClass}>
                    My Exhibitions
                  </NavLink>
                  <Link
                    to="/me?tab=publications"
                    className="block rounded-lg px-3 py-2.5 text-sm font-medium text-ink-soft hover:bg-sand/50 hover:text-ink"
                  >
                    Publications
                  </Link>
                  <NavLink to="/collections" className={mobileLinkClass}>
                    My Collections
                  </NavLink>
                  <Link
                    to="/me?tab=liked"
                    className="block rounded-lg px-3 py-2.5 text-sm font-medium text-ink-soft hover:bg-sand/50 hover:text-ink"
                  >
                    Liked Exhibitions
                  </Link>
                  <NavLink to={curatorPath(user.username)} className={mobileLinkClass}>
                    Public Profile
                  </NavLink>
                  <NavLink to="/profile" className={mobileLinkClass}>
                    Settings
                  </NavLink>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setHelpOpen(true);
                    }}
                    className="block w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium text-ink-soft hover:bg-sand/50 hover:text-ink"
                  >
                    Help
                  </button>
                  {isAdmin && (
                    <NavLink to="/admin" className={mobileLinkClass}>
                      Admin Panel
                    </NavLink>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="block w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium text-terracotta hover:bg-terracotta/10"
                  >
                    Log Out
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    to="/login"
                    state={{ from: location }}
                    className="inline-flex items-center justify-center rounded-full border border-ink/20 px-4 py-2 text-sm font-medium text-ink hover:bg-sand/60"
                  >
                    Log in
                  </Link>
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center rounded-full bg-ink px-4 py-2 text-sm font-medium text-ivory hover:bg-ink-soft"
                  >
                    Sign up
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Museum Guide modal */}
      <Modal open={helpOpen} onClose={() => setHelpOpen(false)} title="Vernissage Guide">
        <div className="space-y-4 text-sm leading-relaxed text-ink-soft">
          <div>
            <h3 className="font-serif text-lg text-ink">Walking in the 3D Gallery</h3>
            <p className="mt-1">
              Use <span className="font-medium text-ink">WASD</span> or arrow keys to walk, drag
              with your mouse to look around, and click any framed painting to zoom in and read the
              curator&apos;s wall note or leave a reaction. Press{' '}
              <span className="font-medium text-ink">Esc</span> to step back.
            </p>
          </div>
          <div>
            <h3 className="font-serif text-lg text-ink">Curating an Exhibition</h3>
            <p className="mt-1">
              Open <span className="font-medium text-ink">Create</span> to drag up to 12 works from
              The Met Open Access collection (or your own PhotoStudio paintings) onto four gallery
              walls. Add at least 3 works to publish your exhibition.
            </p>
          </div>
          <div>
            <h3 className="font-serif text-lg text-ink">PhotoStudio</h3>
            <p className="mt-1">
              Upload any photo directly in the browser to repaint it in the color palette and oil
              brushwork of any Met masterpiece.
            </p>
          </div>
        </div>
      </Modal>
      <AccessibilityModal open={a11yOpen} onClose={() => setA11yOpen(false)} />
    </header>
  );
}
