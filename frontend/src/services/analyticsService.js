import apiClient from './apiClient';

export async function fetchDashboardAnalytics(params = {}) {
  const response = await apiClient.get('/analytics/dashboard', { params });
  return response.data;
}

export async function fetchAnalyticsReports(params = {}) {
  const response = await apiClient.get('/analytics/reports', { params });
  return response.data;
}

export async function fetchRiskAnalysis(params = {}) {
  const response = await apiClient.get('/analytics/risk', { params });
  return response.data;
}

export async function fetchDemandAnalysis(params = {}) {
  const response = await apiClient.get('/analytics/demand', { params });
  return response.data;
}

export async function fetchExposureSummary(params = {}) {
  const response = await apiClient.get('/analytics/exposure', { params });
  return response.data;
}

export async function fetchRecommendations(params = {}) {
  const response = await apiClient.get('/recommendations', { params });
  return response.data;
}
