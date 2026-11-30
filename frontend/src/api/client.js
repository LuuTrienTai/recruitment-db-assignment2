const baseURL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/+$/, '');
const TOKEN_KEY = 'talenthub_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest(path, method = 'GET', payload, { auth = true } = {}) {
  const headers = {};
  if (payload !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (auth) {
    const token = getStoredToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response;
  try {
    response = await fetch(`${baseURL}${path}`, {
      method,
      headers,
      ...(payload !== undefined && { body: JSON.stringify(payload) }),
    });
  } catch {
    throw new Error('The API could not be reached. Check that the backend is running.');
  }

  if (response.status === 204) return null;
  const body = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && auth) {
      setStoredToken('');
    }
    const detail = body?.detail;
    if (Array.isArray(detail)) {
      const first = detail[0];
      const field = first?.loc?.at(-1)?.toString().replaceAll('_', ' ');
      throw new Error(first ? `${field}: ${first.msg}` : 'Some fields are invalid.');
    }
    const err = new Error(typeof detail === 'string' ? detail : `Request failed (HTTP ${response.status}).`);
    err.status = response.status;
    throw err;
  }

  return body;
}
