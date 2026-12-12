// One shared axios instance for the whole app: adds the token to every request and reads API errors.
import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const TOKEN_KEY = 'vernissage-token';

// Sent on window when the server rejects our token; AuthContext logs out and opens /login
export const AUTH_EXPIRED_EVENT = 'vernissage:auth-expired';

const http = axios.create({ baseURL: API_URL });

// If the user is logged in, send the token in the Authorization header
http.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// If the server says 401 while we had a token, the token is old: forget it and tell AuthContext.
// (A wrong password also gives 401, but then there is no token yet, so nothing happens here.)
http.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
    return Promise.reject(error);
  }
);

// True when a request was cancelled on purpose (for example the page closed before it finished)
export function isCanceled(error) {
  return axios.isCancel(error);
}

// Turns an axios error into { code, status, message, fieldErrors } for error boxes and forms.
// The server always answers { error: { code, message, details: [{ path, message }] } } (plan section 6).
export function getApiError(error, fallback = 'Something went wrong. Please try again.') {
  // Not a request error at all (for example a bug in the code): keep the general message
  if (!error?.isAxiosError) {
    return { code: 'UNKNOWN_ERROR', status: 0, message: fallback, fieldErrors: {} };
  }
  if (!error.response) {
    return {
      code: 'NETWORK_ERROR',
      status: 0,
      message: "Can't reach the server. Check your connection and try again.",
      fieldErrors: {},
    };
  }

  const apiError = error.response.data?.error ?? {};
  const fieldErrors = {};
  for (const detail of apiError.details ?? []) {
    // Keep the first message for each field, for example { password: 'Password must be ...' }
    if (detail.path && !fieldErrors[detail.path]) fieldErrors[detail.path] = detail.message;
  }

  return {
    code: apiError.code ?? 'UNKNOWN_ERROR',
    status: error.response.status,
    message: apiError.message || fallback,
    fieldErrors,
  };
}

export default http;
