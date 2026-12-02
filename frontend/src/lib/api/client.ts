import type { PageMeta } from './types';

export type AuthFailure = 'expired' | 'password';

let authFailureHandler: ((kind: AuthFailure) => void) | null = null;

/** The auth provider registers this so any 401 or forced password change reaches the router. */
export function setAuthFailureHandler(handler: ((kind: AuthFailure) => void) | null) {
  authFailureHandler = handler;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  readonly requestId?: string;

  constructor(status: number, code: string, message: string, details?: unknown, requestId?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  form?: FormData;
  query?: Record<string, string | number | boolean | undefined | null>;
  /** Used by the session probe, where a 401 only means "not signed in". */
  skipAuthHandler?: boolean;
  signal?: AbortSignal;
}

export interface ApiResult<T> {
  data: T;
  meta?: PageMeta;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const queryString = params.toString();
  return `/api${path}${queryString ? `?${queryString}` : ''}`;
}

const GENERIC_MESSAGE = 'Something went wrong. Please try again.';

/** The single door to the backend: same-origin, cookie session, envelopes unwrapped. */
export async function api<T = unknown>(path: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  let body: BodyInit | undefined;
  if (options.form) {
    body = options.form;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method: options.method ?? 'GET',
      headers,
      body,
      credentials: 'include',
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check your connection and try again.');
  }

  if (response.status === 204) return { data: undefined as T };

  let payload: { data?: T; meta?: PageMeta; error?: { code: string; message: string; details?: unknown; requestId?: string } } | null = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const failure = payload?.error;
    if (!failure) throw new ApiError(response.status, 'UNEXPECTED_RESPONSE', GENERIC_MESSAGE);
    const error = new ApiError(response.status, failure.code, failure.message || GENERIC_MESSAGE, failure.details, failure.requestId);
    if (!options.skipAuthHandler && authFailureHandler) {
      if (response.status === 401 && failure.code !== 'INVALID_CREDENTIALS') authFailureHandler('expired');
      if (response.status === 403 && failure.code === 'PASSWORD_CHANGE_REQUIRED') authFailureHandler('password');
    }
    throw error;
  }

  if (!payload) throw new ApiError(response.status, 'UNEXPECTED_RESPONSE', GENERIC_MESSAGE);
  return { data: payload.data as T, meta: payload.meta };
}

/** Text that is always safe to show to a person. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return GENERIC_MESSAGE;
}

/** Field-level problems from a `VALIDATION_ERROR` or `NOT_PUBLISHABLE`, keyed by path. */
export function errorDetails(error: unknown): { path: string; message: string }[] {
  if (!(error instanceof ApiError) || !Array.isArray(error.details)) return [];
  return (error.details as { path?: string; message?: string }[])
    .filter((item) => typeof item?.message === 'string')
    .map((item) => ({ path: item.path ?? '', message: item.message as string }));
}
