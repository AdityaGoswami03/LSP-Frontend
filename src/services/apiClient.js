import { BRAND } from '../config/brand';

/**
 * Lightweight HTTP wrapper for the LinkedIn Publishing Microservice API.
 * Throws structured ApiError objects so callers can gracefully fall back
 * or surface backend validation messages.
 */
export class ApiError extends Error {
  constructor(message, status, details = null, code = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

export async function request(path, options = {}) {
  const token = localStorage.getItem('lps_auth_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${BRAND.apiBaseUrl}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const payload = isJson ? await response.json() : null;

  if (!response.ok) {
    const message =
      payload?.error?.message ||
      payload?.message ||
      `Request failed with status ${response.status}`;
    const code = payload?.error?.code || null;
    throw new ApiError(message, response.status, payload, code);
  }

  return payload;
}

/**
 * Checks whether the Express microservice backend is reachable and inspects DB/Redis health.
 */
export async function checkBackendHealth() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`${BRAND.apiBaseUrl}/health`, {
      signal: controller.signal,
      credentials: 'include',
    });
    clearTimeout(timer);

    const isJson = res.headers.get('content-type')?.includes('application/json');
    const data = isJson ? await res.json() : null;

    return {
      reachable: true,
      healthy: res.ok,
      database: data?.database?.status || (res.ok ? 'connected' : 'unknown'),
      redis: data?.redis?.status || (res.ok ? 'connected' : 'unknown'),
    };
  } catch {
    return {
      reachable: false,
      healthy: false,
      database: 'disconnected',
      redis: 'disconnected',
    };
  }
}
