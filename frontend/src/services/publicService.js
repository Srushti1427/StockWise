import apiClient from './apiClient';

export async function getApprovedFeedback(params = {}) {
  const response = await apiClient.get('/public/feedback', { params });
  return response.data;
}

export async function submitPublicFeedback(payload) {
  const response = await apiClient.post('/public/feedback', payload);
  return response.data;
}

export async function getAdminFeedback(params = {}) {
  const response = await apiClient.get('/public/feedback/admin', { params });
  return response.data;
}

export async function moderateFeedback(id, payload) {
  const response = await apiClient.patch(`/public/feedback/${id}/moderate`, payload);
  return response.data;
}

export async function deleteFeedback(id) {
  const response = await apiClient.delete(`/public/feedback/${id}`);
  return response.data;
}

export async function getProjectLikes() {
  const response = await apiClient.get('/public/likes');
  return response.data;
}

export async function toggleProjectLike() {
  const response = await apiClient.post('/public/likes/toggle');
  return response.data;
}

