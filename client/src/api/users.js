// API calls for the logged-in user's own account (/api/users/me).
import http from './http.js';

// -> { user, stats: { exhibitions, publishedExhibitions, photos, likedExhibitions } }
export async function getProfile({ signal } = {}) {
  const { data } = await http.get('/users/me', { signal });
  return data;
}

// Published exhibitions the logged-in user has liked (newest like first)
export async function getLikedExhibitions({ signal } = {}) {
  const { data } = await http.get('/users/me/likes', { signal });
  return data.items;
}

// Body { username?, bio? } -> user (409 with a username field error if it is taken)
export async function updateProfile({ username, bio }) {
  const payload = {};
  if (username !== undefined) payload.username = username;
  if (bio !== undefined) payload.bio = bio;
  const { data } = await http.patch('/users/me', payload);
  return data.user;
}

// Uploads a compressed avatar image (JPG/PNG/WebP, max 512 KB) -> updated user
export async function uploadAvatar(blob) {
  const form = new FormData();
  form.append('avatar', blob, 'avatar.jpg');
  const { data } = await http.put('/users/me/avatar', form);
  return data.user;
}

// Removes the user's profile picture -> updated user
export async function deleteAvatar() {
  const { data } = await http.delete('/users/me/avatar');
  return data.user;
}

// 400 with a currentPassword field error if the current password is wrong
export async function changePassword({ currentPassword, newPassword }) {
  await http.patch('/users/me/password', { currentPassword, newPassword });
}

// Updates privacy, sharing, follower interaction, and notification preferences -> updated user
export async function updateSettings(settings) {
  const { data } = await http.patch('/users/me/settings', settings);
  return data.user;
}

// Temporarily deactivates the account (hides profile and content until next login).
export async function deactivateAccount({ password }) {
  await http.post('/users/me/deactivate', { password });
}

// Deletes the account and everything the user made. 400 with a password field error if it is wrong,
// 400 LAST_ADMIN for the only admin.
export async function deleteAccount({ password }) {
  await http.delete('/users/me', { data: { password } });
}
