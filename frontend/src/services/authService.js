import apiClient from './apiClient';

export async function registerUser(payload) {
  const response = await apiClient.post('/auth/register', payload);
  return response.data;
}

export async function loginUser(credentials) {
  const response = await apiClient.post('/auth/login', credentials);
  return response.data;
}

export async function loginAdmin(credentials) {
  const response = await apiClient.post('/auth/admin-login', credentials);
  return response.data;
}

export async function logoutUser() {
  const response = await apiClient.post('/auth/logout');
  return response.data;
}

export async function fetchCurrentUser() {
  const response = await apiClient.get('/auth/me');
  return response.data;
}

export async function updateCurrentUser(payload) {
  const response = await apiClient.patch('/auth/me', payload);
  return response.data;
}
