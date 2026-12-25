import apiClient from './apiClient';

export async function fetchProducts(params = {}) {
  const response = await apiClient.get('/products', { params });
  return response.data;
}

export async function fetchNextProductCode() {
  const response = await apiClient.get('/products/next-code');
  return response.data;
}

export async function fetchProductSuggestions(q = '') {
  const response = await apiClient.get('/products/suggestions', { params: { q } });
  return response.data;
}

export async function fetchCategories() {
  const response = await apiClient.get('/categories');
  return response.data;
}

export async function createCategory(payload) {
  const response = await apiClient.post('/categories', payload);
  return response.data;
}

export async function fetchProductById(id) {
  const response = await apiClient.get(`/products/${id}`);
  return response.data;
}

export async function createProduct(payload) {
  const response = await apiClient.post('/products', payload);
  return response.data;
}

export async function updateProduct(id, payload) {
  const response = await apiClient.patch(`/products/${id}`, payload);
  return response.data;
}

export async function archiveProduct(id) {
  const response = await apiClient.delete(`/products/${id}`);
  return response.data;
}

export async function createBatch(payload) {
  const response = await apiClient.post('/batches', payload);
  return response.data;
}

export async function fetchBatchById(batchId) {
  const response = await apiClient.get(`/batches/${batchId}`);
  return response.data;
}

export async function updateBatch(batchId, payload) {
  const response = await apiClient.patch(`/batches/${batchId}`, payload);
  return response.data;
}
