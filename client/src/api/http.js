// One shared axios instance for the whole app: adds the token to every request and reads API errors.
import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const TOKEN_KEY = 'vernissage-token';

// Sent on window when the server rejects our token; AuthContext logs out and opens /login
export const AUTH_EXPIRED_EVENT = 'vernissage:auth-expired';

const http = axios.create({ baseURL: API_URL });

// --- "Waking up the server" notice ---
// Render's free plan puts the API to sleep after 15 minutes without traffic; the next request then
// takes up to a minute. A request counts as slow after 4 s, but only while we have not heard from the
// server for 15 minutes, so a slow upload or Met search on an awake server does not show the notice.
// ServerWakeNotice shows one notice while at least one slow request is still waiting.
const SLOW_REQUEST_MS = 4000;
const SLEEP_AFTER_MS = 15 * 60 * 1000;
let lastAnswerAt = 0; // when the server last answered (any status); 0 = not yet on this page load
let slowRequests = 0;
const wakeListeners = new Set();

function setSlowRequests(count) {
  slowRequests = count;
  wakeListeners.forEach((listener) => listener());
}

// For useSyncExternalStore: subscribe to changes, read whether the notice should show
export function subscribeServerWaking(listener) {
  wakeListeners.add(listener);
  return () => wakeListeners.delete(listener);
}

export function isServerWaking() {
  return slowRequests > 0;
}

function startWakeTimer(config) {
  if (Date.now() - lastAnswerAt < SLEEP_AFTER_MS) return;
  config.wakeTimer = setTimeout(() => {
    config.wakeSlow = true;
    setSlowRequests(slowRequests + 1);
  }, SLOW_REQUEST_MS);
}

// Called once per request when it ends: answered, failed or cancelled
function stopWakeTimer(config, answered) {
  if (answered) lastAnswerAt = Date.now();
  if (!config) return;
  clearTimeout(config.wakeTimer);
  if (config.wakeSlow) {
    config.wakeSlow = false;
    setSlowRequests(slowRequests - 1);
  }
}

// If the user is logged in, send the token in the Authorization header
http.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  startWakeTimer(config);
  return config;
});

// If the server says 401 while we had a token, the token is old: forget it and tell AuthContext.
// (A wrong password also gives 401, but then there is no token yet, so nothing happens here.)
http.interceptors.response.use(
  (response) => {
    stopWakeTimer(response.config, true);
    return response;
  },
  (error) => {
    stopWakeTimer(error.config, Boolean(error.response));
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
