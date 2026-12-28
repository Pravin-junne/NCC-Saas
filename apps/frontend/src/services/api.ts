import { AuthUser } from '@/types/auth';

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiErrorPayload {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface HealthResponse {
  success: boolean;
  data: {
    status: 'healthy' | 'degraded';
    service: string;
    environment: string;
    uptimeSeconds: number;
    database: 'connected' | 'disconnected';
    timestamp: string;
  };
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

let cachedCsrfToken: string | null = null;

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

export async function ensureCsrfToken(): Promise<string> {
  if (cachedCsrfToken) return cachedCsrfToken;
  const response = await fetch(`${API_BASE_URL}/auth/csrf-token`, {
    credentials: 'include',
  });
  const payload = (await response.json()) as ApiSuccess<{ csrfToken: string }>;
  cachedCsrfToken = payload.data.csrfToken;
  return cachedCsrfToken;
}

export function setCsrfToken(token: string | null): void {
  cachedCsrfToken = token;
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrfToken = await ensureCsrfToken();
    headers.set('X-CSRF-Token', csrfToken);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    method,
    headers,
    credentials: 'include',
  });

  const payload = (await response.json()) as ApiSuccess<T> | ApiErrorPayload;

  if (!response.ok || !payload.success) {
    const errPayload = payload as ApiErrorPayload;
    throw new ApiClientError(
      errPayload.error?.message || 'Request failed',
      response.status,
      errPayload.error?.code || 'REQUEST_FAILED',
    );
  }

  return payload.data;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch(`${API_BASE_URL}/health`, {
    credentials: 'include',
  });
  return (await response.json()) as HealthResponse;
}

export async function loginRequest(email: string, password: string): Promise<AuthUser> {
  const data = await apiRequest<{ user: AuthUser; csrfToken: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setCsrfToken(data.csrfToken);
  return data.user;
}

export async function logoutRequest(): Promise<void> {
  await apiRequest<{ message: string }>('/auth/logout', { method: 'POST' });
  setCsrfToken(null);
}

export async function fetchMeRequest(): Promise<AuthUser> {
  const data = await apiRequest<{ user: AuthUser }>('/auth/me');
  return data.user;
}
