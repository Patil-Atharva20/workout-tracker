const configuredApiBase = import.meta.env.VITE_API_URL;
const API_BASE = (configuredApiBase ?? (import.meta.env.DEV ? 'http://localhost:5000' : '')).replace(
  /\/$/,
  '',
);

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method || 'GET').toUpperCase();
  const headers = new Headers(init.headers);

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    headers.set('X-Requested-With', 'WorkoutTracker');
  }

  return fetch(apiUrl(path), {
    ...init,
    method,
    headers,
    credentials: 'include',
  });
}

export async function getApiError(response: Response, fallback: string): Promise<string> {
  const data: unknown = await response.json().catch(() => null);
  if (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string') {
    return data.error;
  }
  return fallback;
}
