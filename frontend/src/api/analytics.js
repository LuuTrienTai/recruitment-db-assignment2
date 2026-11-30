import { apiRequest } from './client.js';

function toQuery(paramsObj = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(paramsObj)) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      params.set(key, String(value).trim());
    }
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}

export const AnalyticsApi = {
  options: () => apiRequest('/api/analytics/options'),
  applicationReport: (params = {}) => apiRequest(`/api/analytics/application-report${toQuery(params)}`),
  employerBudget: (params = {}) => apiRequest(`/api/analytics/employer-budget${toQuery(params)}`),
  candidateAcceptance: (params = {}) => apiRequest(`/api/analytics/candidate-acceptance${toQuery(params)}`),
};
