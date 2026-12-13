// Top bar: logo, main links and account links; below 1024 px the links move into a hamburger menu
// (at tablet widths the full bar, with the profile link and an admin's extra link, does not fit).
import { startTransition, useEffect, useId, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../../hooks/useAuth.js';
import Button from '../ui/Button.jsx';

function desktopLinkClass({ isActive }) {
  return (
    'rounded-sm text-sm font-medium whitespace-nowrap transition-colors ' +
    'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass ' +
    (isActive
      ? 'text-ink underline decoration-brass decoration-2 underline-offset-8'
      : 'text-ink-soft hover:text-ink')
  );
}

function mobileLinkClass({ isActive }) {
  return (
    'block rounded-lg px-3 py-3 text-base font-medium transition-colors ' +
    'focus-visible:outline-2 focus-visible:outline-brass ' +
    (isActive ? 'bg-cream-dark text-ink' : 'text-ink-soft hover:bg-cream-dark hover:text-ink')
  );
}

function MenuIcon({ open }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    >
      {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
    </svg>
  );
}

export default function Navbar() {
  const { user, loading, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const menuId = useId();

  // The menu remembers the page it was opened on, so it closes by itself after moving to another page
  const [menuOpenOn, setMenuOpenOn] = useState(null);
  const menuOpen = menuOpenOn === location.pathname;

  // Esc closes the mobile menu
  useEffect(() => {
    if (!menuOpen) return undefined;
    function handleKeyDown(event) {
      if (event.key === 'Escape') setMenuOpenOn(null);
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  // One transition with the page change: on a protected page (like /me) ProtectedRoute would
  // otherwise see the logged-out user first and send us to /login instead of the home page
  function handleLogout() {
    startTransition(() => {
      setMenuOpenOn(null);
      navigate('/');
      logout();
    });
  }

  const isAdmin = user?.role === 'admin';
  const links = [
    { to: '/explore', label: 'Explore' },
    { to: '/collection', label: 'Collection' },
    ...(user ? [{ to: '/me', label: 'My exhibitions' }] : []),
    ...(isAdmin ? [{ to: '/admin', label: 'Admin' }] : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-cream/95 backdrop-blur">
      <nav
        aria-label="Main"
        className="mx-auto flex h-16 max-w-6xl items-center gap-4 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] xl:gap-8"
      >
        <Link
          to="/"
          className="rounded-sm font-serif text-2xl font-semibold tracking-tight text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass"
        >
          Vernissage
        </Link>

        {/* Desktop links (1024 px and wider) */}
        <ul className="hidden items-center gap-5 lg:flex xl:gap-7">
          {links.map((link) => (
            <li key={link.to}>
              <NavLink to={link.to} className={desktopLinkClass}>
                {link.label}
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="ml-auto hidden items-center gap-3 lg:flex">
          {/* While the saved session is being checked, show nothing instead of the wrong buttons */}
          {loading ? null : user ? (
            <>
              <Button to="/exhibitions/new" size="sm">
                New exhibition
              </Button>
              <NavLink
                to="/profile"
                className={({ isActive }) =>
                  `max-w-36 truncate rounded-full px-2 py-1 xl:max-w-48 text-sm hover:text-ink focus-visible:outline-2 focus-visible:outline-brass ${
                    isActive ? 'text-ink underline underline-offset-4' : 'text-ink-soft'
                  }`
                }
                title={`Logged in as ${user.username}. Open your profile`}
              >
                {user.username}
              </NavLink>
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                Log out
              </Button>
            </>
          ) : (
            <>
              <Button to="/login" state={{ from: location }} variant="ghost" size="sm">
                Log in
              </Button>
              <Button to="/register" size="sm">
                Sign up
              </Button>
            </>
          )}
        </div>

        {/* Hamburger button (below 1024 px) */}
        <button
          type="button"
          className="-mr-2 ml-auto inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-cream-dark focus-visible:outline-2 focus-visible:outline-brass lg:hidden"
          aria-expanded={menuOpen}
          aria-controls={menuId}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          onClick={() => setMenuOpenOn(menuOpen ? null : location.pathname)}
        >
          <MenuIcon open={menuOpen} />
        </button>
      </nav>

      {/* Mobile menu */}
      {menuOpen && (
        <div
          id={menuId}
          className="border-t border-ink/10 pr-[max(1rem,env(safe-area-inset-right))] pb-4 pl-[max(1rem,env(safe-area-inset-left))] lg:hidden"
        >
          <ul className="space-y-1 pt-3">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink to={link.to} className={mobileLinkClass}>
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>

          {!loading && (
            <div className="mt-3 border-t border-ink/10 pt-4">
              {user ? (
                <div className="space-y-3">
                  <Button to="/exhibitions/new" className="w-full">
                    New exhibition
                  </Button>
                  <div className="flex items-center justify-between gap-3">
                    <p className="min-w-0 truncate text-sm text-ink-soft">
                      Logged in as{' '}
                      <Link
                        to="/profile"
                        className="font-medium text-ink underline underline-offset-4 hover:text-brass"
                      >
                        {user.username}
                      </Link>
                    </p>
                    <Button variant="secondary" size="sm" onClick={handleLogout}>
                      Log out
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <Button to="/login" state={{ from: location }} variant="secondary">
                    Log in
                  </Button>
                  <Button to="/register">Sign up</Button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
