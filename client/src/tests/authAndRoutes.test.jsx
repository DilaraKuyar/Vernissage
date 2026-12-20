// Component tests for AuthContext, ProtectedRoute, and AdminRoute.
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../api/auth.js';
import { AUTH_EXPIRED_EVENT, TOKEN_KEY } from '../api/http.js';
import AdminRoute from '../components/layout/AdminRoute.jsx';
import Navbar from '../components/layout/Navbar.jsx';
import ProtectedRoute from '../components/layout/ProtectedRoute.jsx';
import { AuthContext, AuthProvider } from '../context/AuthContext.jsx';
import { useAuth } from '../hooks/useAuth.js';

vi.mock('../api/auth.js', () => ({
  me: vi.fn(),
  login: vi.fn(),
  register: vi.fn(),
}));

function LocationEcho() {
  const location = useLocation();
  return (
    <div>
      <span data-testid="path">{location.pathname}</span>
      <span data-testid="reason">{location.state?.reason ?? ''}</span>
      <span data-testid="flash">{location.state?.flash ?? ''}</span>
    </div>
  );
}

describe('ProtectedRoute & AdminRoute', () => {
  it('redirects guests to /login with reason=protected', () => {
    render(
      <MemoryRouter initialEntries={['/me']}>
        <AuthContext value={{ user: null, loading: false }}>
          <Routes>
            <Route
              path="/me"
              element={
                <ProtectedRoute>
                  <p>Secret exhibitions</p>
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<LocationEcho />} />
          </Routes>
        </AuthContext>
      </MemoryRouter>
    );
    expect(screen.getByTestId('path')).toHaveTextContent('/login');
    expect(screen.getByTestId('reason')).toHaveTextContent('protected');
  });

  it('shows a loading indicator while session check is running', () => {
    render(
      <MemoryRouter initialEntries={['/me']}>
        <AuthContext value={{ user: null, loading: true }}>
          <ProtectedRoute>
            <p>Secret exhibitions</p>
          </ProtectedRoute>
        </AuthContext>
      </MemoryRouter>
    );
    expect(screen.getByText(/checking your session/i)).toBeInTheDocument();
  });

  it('blocks regular users from AdminRoute and allows admins', () => {
    const { rerender } = render(
      <MemoryRouter initialEntries={['/admin']}>
        <AuthContext value={{ user: { username: 'curator', role: 'user' }, loading: false }}>
          <Routes>
            <Route
              path="/admin"
              element={
                <AdminRoute>
                  <p>Admin panel</p>
                </AdminRoute>
              }
            />
            <Route path="/" element={<LocationEcho />} />
          </Routes>
        </AuthContext>
      </MemoryRouter>
    );
    expect(screen.getByTestId('path')).toHaveTextContent('/');
    expect(screen.getByTestId('flash')).toHaveTextContent(/only admins/i);

    rerender(
      <MemoryRouter initialEntries={['/admin']}>
        <AuthContext value={{ user: { username: 'boss', role: 'admin' }, loading: false }}>
          <AdminRoute>
            <p>Admin panel</p>
          </AdminRoute>
        </AuthContext>
      </MemoryRouter>
    );
    expect(screen.getByText('Admin panel')).toBeInTheDocument();
  });
});

describe('AuthProvider', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  function SessionPanel() {
    const { user, loading, login, logout } = useAuth();
    return (
      <div>
        <span data-testid="user">{loading ? 'loading' : (user?.username ?? 'guest')}</span>
        <button type="button" onClick={() => login({ email: 'a@b.com', password: 'secret' })}>
          Sign in
        </button>
        <button type="button" onClick={logout}>
          Sign out
        </button>
      </div>
    );
  }

  it('restores session from token, supports login/logout, and reacts to AUTH_EXPIRED_EVENT', async () => {
    const user = userEvent.setup();
    localStorage.setItem(TOKEN_KEY, 'saved-jwt');
    authApi.me.mockResolvedValue({ username: 'dilara', role: 'user' });
    authApi.login.mockResolvedValue({
      token: 'fresh-jwt',
      user: { username: 'admin', role: 'admin' },
    });

    render(
      <MemoryRouter initialEntries={['/profile']}>
        <AuthProvider>
          <Routes>
            <Route path="/profile" element={<SessionPanel />} />
            <Route path="/login" element={<LocationEcho />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByTestId('user')).toHaveTextContent('dilara');

    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(screen.getByTestId('user')).toHaveTextContent('guest');

    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByTestId('user')).toHaveTextContent('admin');
    expect(localStorage.getItem(TOKEN_KEY)).toBe('fresh-jwt');

    act(() => {
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    });
    await waitFor(() => {
      expect(screen.getByTestId('path')).toHaveTextContent('/login');
      expect(screen.getByTestId('reason')).toHaveTextContent('expired');
    });
  });
});

describe('Navbar', () => {
  it('submits quick search to /explore?q= and opens the profile dropdown card', async () => {
    const user = userEvent.setup();
    const logout = vi.fn();

    function ExploreEcho() {
      const location = useLocation();
      return <span data-testid="explore-url">{`${location.pathname}${location.search}`}</span>;
    }

    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthContext
          value={{ user: { username: 'dilara', role: 'admin' }, loading: false, logout }}
        >
          <Navbar />
          <Routes>
            <Route path="/" element={<p>Home</p>} />
            <Route path="/explore" element={<ExploreEcho />} />
          </Routes>
        </AuthContext>
      </MemoryRouter>
    );

    const searchInput = screen.getByLabelText('Search exhibitions');
    await user.type(searchInput, 'monet{Enter}');
    expect(await screen.findByTestId('explore-url')).toHaveTextContent('/explore?q=monet');

    await user.click(screen.getByRole('button', { name: /account menu for dilara/i }));
    expect(screen.getByRole('menuitem', { name: 'My Exhibitions' })).toHaveAttribute('href', '/me');
    expect(screen.getByRole('menuitem', { name: 'Admin Panel' })).toHaveAttribute('href', '/admin');

    await user.click(screen.getByRole('menuitem', { name: 'Log Out' }));
    expect(logout).toHaveBeenCalledTimes(1);
  });
});
