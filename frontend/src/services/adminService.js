import apiClient from './apiClient';

export async function fetchAdminDashboard() {
  const response = await apiClient.get('/admin/dashboard');
  return response.data;
}

export async function fetchAdminUsers(params = {}) {
  const response = await apiClient.get('/admin/users', { params });
  return response.data;
}

export async function fetchAdminUserDetail(id) {
  const response = await apiClient.get(`/admin/users/${id}`);
  return response.data;
}

export async function updateAdminUser(id, payload) {
  const response = await apiClient.patch(`/admin/users/${id}`, payload);
  return response.data;
}

export async function fetchAdminInventory(params = {}) {
  const response = await apiClient.get('/admin/inventory', { params });
  return response.data;
}

export async function fetchAdminProductDetail(id) {
  const response = await apiClient.get(`/admin/products/${id}`);
  return response.data;
}

export async function fetchAdminSalesBilling(params = {}) {
  const response = await apiClient.get('/admin/sales-billing', { params });
  return response.data;
}

export async function fetchAdminTransfers(params = {}) {
  const response = await apiClient.get('/admin/transfers', { params });
  return response.data;
}

export async function interveneAdminTransfer(id, payload) {
  const response = await apiClient.post(`/admin/transfers/${id}/intervene`, payload);
  return response.data;
}

export async function fetchAdminNotifications(params = {}) {
  const response = await apiClient.get('/admin/notifications', { params });
  return response.data;
}

export async function sendAdminAnnouncement(payload) {
  const response = await apiClient.post('/admin/announcements', payload);
  return response.data;
}

