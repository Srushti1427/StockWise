import apiClient from './apiClient';

export async function fetchNotifications(params = {}) {
  const response = await apiClient.get('/notifications', { params });
  return response.data;
}

export async function fetchUnreadNotificationCount() {
  const response = await apiClient.get('/notifications/unread-count');
  return response.data;
}

export async function markNotificationRead(id) {
  const response = await apiClient.patch(`/notifications/${id}/read`);
  return response.data;
}

export async function markAllNotificationsRead() {
  const response = await apiClient.patch('/notifications/read-all');
  return response.data;
}

export async function deleteNotification(id) {
  const response = await apiClient.delete(`/notifications/${id}`);
  return response.data;
}

