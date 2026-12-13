// API calls for the logged-in user's own account (/api/users/me).
import http from './http.js';

// -> { user, stats: { exhibitions, publishedExhibitions, photos } }
export async function getProfile({ signal } = {}) {
  const { data } = await http.get('/users/me', { signal });
  return data;
}

// Body { username } -> user (409 with a username field error if it is taken)
export async function updateProfile({ username }) {
  const { data } = await http.patch('/users/me', { username });
  return data.user;
}

// 400 with a currentPassword field error if the current password is wrong
export async function changePassword({ currentPassword, newPassword }) {
  await http.patch('/users/me/password', { currentPassword, newPassword });
}

// Deletes the account and everything the user made. 400 with a password field error if it is wrong,
// 400 LAST_ADMIN for the only admin.
export async function deleteAccount({ password }) {
  await http.delete('/users/me', { data: { password } });
}
