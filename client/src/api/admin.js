// API calls for the admin panel (/api/admin). Only admins can use these.
import http from './http.js';

// Returns { users, exhibitions, published, comments, likes }
export async function getStats() {
  const { data } = await http.get('/admin/stats');
  return data;
}

// Returns { items, total, page, limit }
export async function getUsers(params = {}) {
  const { data } = await http.get('/admin/users', { params });
  return data;
}

export async function setUserRole(userId, role) {
  const { data } = await http.patch(`/admin/users/${userId}/role`, { role });
  return data;
}

export async function setFeatured(exhibitionId, featured) {
  const { data } = await http.patch(`/admin/exhibitions/${exhibitionId}/featured`, { featured });
  return data;
}
