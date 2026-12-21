// Keeps who is logged in: the token in localStorage (TOKEN_KEY) and the user loaded from /auth/me.
import {
  createContext,
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLocation, useNavigate } from 'react-router';
import * as authApi from '../api/auth.js';
import { AUTH_EXPIRED_EVENT, TOKEN_KEY } from '../api/http.js';

export const AuthContext = createContext(null);

function readToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null; // storage can be blocked, for example in some private windows
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Only wait for /auth/me when there is a saved token
  const [loading, setLoading] = useState(() => Boolean(readToken()));
  const navigate = useNavigate();
  const location = useLocation();

  // The event handler below needs the current page, without re-adding the listener on every page
  const locationRef = useRef(location);
  useEffect(() => {
    locationRef.current = location;
  });

  // Page load: a saved token means "maybe logged in", so ask the server who we are
  useEffect(() => {
    if (!readToken()) return undefined;
    let active = true;
    authApi
      .me()
      .then((me) => {
        if (active) setUser(me);
      })
      .catch(() => {
        // 401: http.js already removed the token and sent AUTH_EXPIRED_EVENT (handled below).
        // Server not reachable: keep the token, so the next page load can try again.
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // The server rejected our token (expired or deleted user): log out and ask to log in again
  useEffect(() => {
    function handleExpired() {
      const from = locationRef.current;
      // The router changes pages inside a transition; doing the same here shows the new page and the
      // logged-out state together, so ProtectedRoute does not redirect first and lose "expired"
      startTransition(() => {
        setUser(null);
        setLoading(false);
        if (from.pathname !== '/login') {
          navigate('/login', { replace: true, state: { from, reason: 'expired' } });
        }
      });
    }
    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
  }, [navigate]);

  // Logging out in another tab logs out this tab too
  useEffect(() => {
    function handleStorage(event) {
      if (event.key === TOKEN_KEY && !event.newValue) setUser(null);
    }
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const saveSession = useCallback(({ token, user: newUser }) => {
    localStorage.setItem(TOKEN_KEY, token);
    setUser(newUser);
    return newUser;
  }, []);

  const login = useCallback(
    async (credentials) => saveSession(await authApi.login(credentials)),
    [saveSession]
  );

  const register = useCallback(
    async (fields) => {
      const result = await authApi.register(fields);
      if (result?.token && result?.user) {
        return saveSession(result);
      }
      return result;
    },
    [saveSession]
  );

  const verifyEmail = useCallback(
    async (payload) => saveSession(await authApi.verifyEmail(payload)),
    [saveSession]
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  // After the profile page changes the account (for example the username)
  const updateUser = useCallback((changed) => setUser(changed), []);

  const value = useMemo(
    () => ({ user, loading, login, register, verifyEmail, logout, updateUser }),
    [user, loading, login, register, verifyEmail, logout, updateUser]
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
