// API calls for accounts (/api/auth): register, verify email, resend code, login and "me".
import http from './http.js';

// Body { username, email, password } -> { requiresVerification: true, email, message }
export async function register({ username, email, password }) {
  const { data } = await http.post('/auth/register', { username, email, password });
  return data;
}

// Body { email, code } -> { token, user }
export async function verifyEmail({ email, code }) {
  const { data } = await http.post('/auth/verify-email', { email, code });
  return data;
}

// Body { email } -> { message, email? }
export async function resendVerification({ email }) {
  const { data } = await http.post('/auth/resend-verification', { email });
  return data;
}

// Body { email, password } -> { token, user }
export async function login({ email, password }) {
  const { data } = await http.post('/auth/login', { email, password });
  return data;
}

// Body { email } -> { message, email? }
export async function forgotPassword({ email }) {
  const { data } = await http.post('/auth/forgot-password', { email });
  return data;
}

// Body { email, code } -> { valid: true }
export async function verifyResetCode({ email, code }) {
  const { data } = await http.post('/auth/verify-reset-code', { email, code });
  return data;
}

// Body { email, code, newPassword } -> { message }
export async function resetPassword({ email, code, newPassword }) {
  const { data } = await http.post('/auth/reset-password', { email, code, newPassword });
  return data;
}

// The logged-in user (needs the token) -> user
export async function me() {
  const { data } = await http.get('/auth/me');
  return data.user;
}
