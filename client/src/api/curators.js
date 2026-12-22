// API calls for curator discovery, public curator pages, and follow actions (/api/curators).
import http from './http.js';

// Instagram-style people search -> CuratorSearchCard[]
export async function searchCurators(query = '', { limit = 8, signal } = {}) {
  const params = { limit };
  if (query && query.trim()) params.q = query.trim();
  const { data } = await http.get('/curators', { params, signal });
  return data.items ?? [];
}

// Returns { curator: { _id, username, bio, avatarUrl, memberSince, followersCount, followingCount, isFollowing },
//   exhibitions: { items, total, page, limit } }.
export async function getCurator(username, params = {}, { signal } = {}) {
  const { data } = await http.get(`/curators/${encodeURIComponent(username)}`, { params, signal });
  return data;
}

export async function followCurator(username) {
  const { data } = await http.post(`/curators/${encodeURIComponent(username)}/follow`);
  return data;
}

export async function unfollowCurator(username) {
  const { data } = await http.delete(`/curators/${encodeURIComponent(username)}/follow`);
  return data;
}

export async function getCuratorFollowers(username, { signal } = {}) {
  const { data } = await http.get(`/curators/${encodeURIComponent(username)}/followers`, {
    signal,
  });
  return data;
}

export async function getCuratorFollowing(username, { signal } = {}) {
  const { data } = await http.get(`/curators/${encodeURIComponent(username)}/following`, {
    signal,
  });
  return data;
}
