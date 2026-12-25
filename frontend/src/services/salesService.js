import apiClient from './apiClient';

export async function recordSale(payload) {
  const response = await apiClient.post('/sales', payload);
  return response.data;
}

export async function fetchSales(params = {}) {
  const response = await apiClient.get('/sales', { params });
  return response.data;
}

export async function fetchMovements(params = {}) {
  const response = await apiClient.get('/movements', { params });
  return response.data;
}
