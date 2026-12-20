// API calls for user notifications (/api/notifications).
import http from './http.js';

export async function listNotifications(params = {}, { signal } = {}) {
  const { data } = await http.get('/notifications', { params, signal });
  return data;
}

export async function markNotificationRead(id) {
  const { data } = await http.patch(`/notifications/${id}/read`);
  return data;
}

export async function markAllNotificationsRead() {
  const { data } = await http.patch('/notifications/read-all');
  return data;
}

export async function deleteNotification(id) {
  const { data } = await http.delete(`/notifications/${id}`);
  return data;
}
