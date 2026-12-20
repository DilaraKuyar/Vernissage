// Personal social APIs: following/followers lists and activity feed (/api/users/me/...).
import http from './http.js';

export async function getMyFollowing({ signal } = {}) {
  const { data } = await http.get('/users/me/following', { signal });
  return data;
}

export async function getMyFollowers({ signal } = {}) {
  const { data } = await http.get('/users/me/followers', { signal });
  return data;
}

// params: { type?: 'all' | 'exhibition' | 'collection' | 'interaction', limit?: number }
export async function getActivityFeed(params = {}, { signal } = {}) {
  const { data } = await http.get('/users/me/feed', { params, signal });
  return data;
}
