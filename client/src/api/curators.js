// API calls for public curator pages (/api/curators). No login needed.
import http from './http.js';

// Returns { curator: { username, bio, memberSince }, exhibitions: { items, total, page, limit } }.
// Only published exhibitions are listed. A 404 means there is no such user.
export async function getCurator(username, params = {}, { signal } = {}) {
  const { data } = await http.get(`/curators/${encodeURIComponent(username)}`, { params, signal });
  return data;
}
