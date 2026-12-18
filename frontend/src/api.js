const API_BASE = '/api';

export function getStoredToken() {
  return localStorage.getItem('ourbook_token');
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem('ourbook_token', token);
  } else {
    localStorage.removeItem('ourbook_token');
  }
}

export async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}
