import apiClient from './apiClient';

export async function searchPosProducts(q = '') {
  const response = await apiClient.get('/pos/products', { params: { q } });
  return response.data;
}

export async function createPosBill(payload) {
  const response = await apiClient.post('/pos/bills', payload);
  return response.data;
}

export async function listPosBills(params = {}) {
  const response = await apiClient.get('/pos/bills', { params });
  return response.data;
}

export async function getPosBillById(id) {
  const response = await apiClient.get(`/pos/bills/${id}`);
  return response.data;
}

export async function getPosStats() {
  const response = await apiClient.get('/pos/stats');
  return response.data;
}

