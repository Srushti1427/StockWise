import apiClient from './apiClient';

export async function browseMarketplaceListings(params = {}) {
  const response = await apiClient.get('/marketplace/listings', { params });
  return response.data;
}

export async function fetchMarketplaceListingById(id) {
  const response = await apiClient.get(`/marketplace/listings/${id}`);
  return response.data;
}

export async function fetchMyListings() {
  const response = await apiClient.get('/marketplace/my-listings');
  return response.data;
}

export async function createSurplusListing(payload) {
  const response = await apiClient.post('/marketplace/listings', payload);
  return response.data;
}

export async function closeSurplusListing(id) {
  const response = await apiClient.patch(`/marketplace/listings/${id}/close`);
  return response.data;
}

export async function createTransferRequest(payload) {
  const response = await apiClient.post('/transfers', payload);
  return response.data;
}

export async function fetchTransfers(params = {}) {
  const response = await apiClient.get('/transfers', { params });
  return response.data;
}

export async function fetchTransferById(id) {
  const response = await apiClient.get(`/transfers/${id}`);
  return response.data;
}

export async function approveTransfer(id) {
  const response = await apiClient.patch(`/transfers/${id}/approve`);
  return response.data;
}

export async function rejectTransfer(id, reason = '') {
  const response = await apiClient.patch(`/transfers/${id}/reject`, { reason });
  return response.data;
}

export async function cancelTransfer(id) {
  const response = await apiClient.patch(`/transfers/${id}/cancel`);
  return response.data;
}

export async function confirmTransferHandover(id) {
  const response = await apiClient.patch(`/transfers/${id}/confirm-handover`);
  return response.data;
}
