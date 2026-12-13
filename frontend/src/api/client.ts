import type { FastAPIValidationItem } from '../types/api';

const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000';

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL;
  const base =
    typeof configured === 'string' && configured.trim().length > 0
      ? configured.trim()
      : DEFAULT_API_BASE_URL;
  return base.replace(/\/+$/, '');
}

export class ApiError extends Error {
  readonly status: number;
  readonly detail?: string;
  readonly isNetworkError: boolean;
  readonly isUnauthorized: boolean;

  constructor(options: {
    message: string;
    status: number;
    detail?: string;
    isNetworkError?: boolean;
  }) {
    super(options.message);
    this.name = 'ApiError';
    this.status = options.status;
    this.detail = options.detail;
    this.isNetworkError = Boolean(options.isNetworkError);
    this.isUnauthorized = options.status === 401;
  }
}

let inMemoryToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export function registerUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

function formatValidationItems(items: FastAPIValidationItem[]): string {
  return items
    .map((item) => {
      const field = item.loc?.slice(-1)[0];
      return field ? `${String(field)}: ${item.msg}` : item.msg;
    })
    .join(' ');
}

function toFriendlyHttpError(
  status: number,
  rawDetail: string | undefined,
  path: string,
): string {
  if (status === 401) {
    if (path === '/auth/login') {
      return 'Incorrect email or password. Please check your credentials and try again.';
    }
    return 'Your session has expired or is no longer valid. Please sign in again.';
  }

  if (status === 400) {
    if (
      path === '/auth/register' &&
      rawDetail &&
      rawDetail.toLowerCase().includes('already register')
    ) {
      return 'An account with this email already exists. Try signing in instead.';
    }
    return rawDetail || 'The request could not be completed. Please review your input.';
  }

  if (status === 404) {
    return rawDetail || 'The requested record could not be found.';
  }

  if (status === 422) {
    return rawDetail || 'Some fields failed validation. Please review your entries.';
  }

  if (status >= 500) {
    return 'The server encountered an unexpected error. Please try again in a moment.';
  }

  return rawDetail || `Request failed with status ${status}.`;
}

async function parseErrorResponse(response: Response, path: string): Promise<ApiError> {
  let rawDetail: string | undefined;

  try {
    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      const body = (await response.json()) as {
        detail?: string | FastAPIValidationItem[];
      };
      if (typeof body.detail === 'string') {
        rawDetail = body.detail;
      } else if (Array.isArray(body.detail)) {
        rawDetail = formatValidationItems(body.detail);
      }
    } else {
      const text = await response.text();
      if (text) rawDetail = text;
    }
  } catch {
    // Ignore body parse errors and fall back to status mapping.
  }

  return new ApiError({
    status: response.status,
    detail: rawDetail,
    message: toFriendlyHttpError(response.status, rawDetail, path),
  });
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  formBody?: URLSearchParams;
  query?: Record<string, string | number | undefined | null>;
  auth?: boolean;
  signal?: AbortSignal;
}

function buildUrl(
  path: string,
  query?: Record<string, string | number | undefined | null>,
): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${getApiBaseUrl()}${normalizedPath}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { method = 'GET', body, formBody, query, auth = true, signal } = options;

  const headers = new Headers();
  headers.set('Accept', 'application/json');

  if (auth && inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  let requestBody: BodyInit | undefined;
  if (formBody) {
    headers.set('Content-Type', 'application/x-www-form-urlencoded');
    requestBody = formBody;
  } else if (body !== undefined) {
    headers.set('Content-Type', 'application/json');
    requestBody = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: requestBody,
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new ApiError({
      status: 0,
      isNetworkError: true,
      message: `Unable to reach the API at ${getApiBaseUrl()}. Verify the FastAPI server is running and CORS allows this origin.`,
    });
  }

  if (!response.ok) {
    const apiError = await parseErrorResponse(response, path);
    if (response.status === 401 && auth && path !== '/auth/login') {
      setAuthToken(null);
      unauthorizedHandler?.();
    }
    throw apiError;
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export async function apiDownload(
  path: string,
  query?: Record<string, string | number | undefined | null>,
): Promise<{ blob: Blob; filename: string | null }> {
  const headers = new Headers();
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method: 'GET',
      headers,
    });
  } catch {
    throw new ApiError({
      status: 0,
      isNetworkError: true,
      message: `Unable to reach the API at ${getApiBaseUrl()}. Verify the FastAPI server is running and CORS allows this origin.`,
    });
  }

  if (!response.ok) {
    const apiError = await parseErrorResponse(response, path);
    if (response.status === 401) {
      setAuthToken(null);
      unauthorizedHandler?.();
    }
    throw apiError;
  }

  const disposition = response.headers.get('content-disposition');
  const match = disposition?.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] ?? null;
  const blob = await response.blob();
  return { blob, filename };
}
