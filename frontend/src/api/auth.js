import { apiRequest } from './client.js';

export const AuthApi = {
  login: (email, password) => apiRequest('/api/auth/login', 'POST', { email, password }, { auth: false }),
  me: () => apiRequest('/api/auth/me'),
  demoAccounts: () => apiRequest('/api/auth/demo-accounts', 'GET', undefined, { auth: false }),
};
