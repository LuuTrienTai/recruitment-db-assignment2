import { apiRequest } from './client.js';

const route = '/api/job-postings';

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

export const JobPostings = {
  options: () => apiRequest(`${route}/form-options`),
  search: (filters = {}) => apiRequest(`${route}/search${toQuery(filters)}`),
  mine: () => apiRequest(`${route}/mine`),
  get: (id) => apiRequest(`${route}/${id}`),
  create: (data) => apiRequest(route, 'POST', data),
  update: (id, data) => apiRequest(`${route}/${id}`, 'PUT', data),
  remove: (id) => apiRequest(`${route}/${id}`, 'DELETE'),
  changeStatus: (id, job_status) => apiRequest(`${route}/${id}/status`, 'PATCH', { job_status }),
  listApplications: (id) => apiRequest(`${route}/${id}/applications`),
  changeApplicationStatus: (id, applicationId, application_status) =>
    apiRequest(`${route}/${id}/applications/${applicationId}/status`, 'PATCH', { application_status }),
};
