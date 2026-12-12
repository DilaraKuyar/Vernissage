// API calls for accounts (/api/auth): register, login and "who am I".
import http from './http.js';

// Body { username, email, password } -> { token, user }
export async function register({ username, email, password }) {
  const { data } = await http.post('/auth/register', { username, email, password });
  return data;
}

// Body { email, password } -> { token, user }
export async function login({ email, password }) {
  const { data } = await http.post('/auth/login', { email, password });
  return data;
}

// The logged-in user (needs the token) -> user
export async function me() {
  const { data } = await http.get('/auth/me');
  return data.user;
}
