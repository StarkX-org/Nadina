export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** RFC 9457 Problem Details as returned by the Nadina API (`application/problem+json`). */
export type ProblemDetails = {
  type: string;
  title: string;
  status: number;
  traceId?: string;
  detail?: string;
  instance?: string;
  /** Field-level validation messages, keyed by camelCase field name. */
  errors?: Record<string, string[]>;
};

type RequestInfo = { method: HttpMethod; path: string };

/** The server answered with a non-2xx status. The HTTP status is authoritative. */
export class ApiError extends Error {
  readonly status: number;
  readonly type: string;
  readonly title: string;
  readonly traceId: string | undefined;
  readonly detail: string | undefined;
  readonly fieldErrors: Record<string, string[]>;
  /** Seconds to wait before retrying, from the `Retry-After` header (e.g. on 429). */
  readonly retryAfterSeconds: number | undefined;
  readonly method: HttpMethod;
  readonly path: string;

  constructor(
    problem: ProblemDetails,
    request: RequestInfo,
    options: { retryAfterSeconds?: number } = {},
  ) {
    super(problem.detail ?? problem.title);
    this.name = 'ApiError';
    this.status = problem.status;
    this.type = problem.type;
    this.title = problem.title;
    this.traceId = problem.traceId;
    this.detail = problem.detail;
    this.fieldErrors = problem.errors ?? {};
    this.retryAfterSeconds = options.retryAfterSeconds;
    this.method = request.method;
    this.path = request.path;
  }

  get isClientError(): boolean {
    return this.status >= 400 && this.status < 500;
  }

  get isServerError(): boolean {
    return this.status >= 500;
  }
}

/** The request never got an HTTP response (offline, DNS, timeout, TLS...). */
export class NetworkError extends Error {
  readonly method: HttpMethod;
  readonly path: string;

  constructor(request: RequestInfo, cause?: unknown) {
    super(`Network request failed: ${request.method} ${request.path}`, { cause });
    this.name = 'NetworkError';
    this.method = request.method;
    this.path = request.path;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function isNetworkError(error: unknown): error is NetworkError {
  return error instanceof NetworkError;
}

function isStringArrayRecord(value: unknown): value is Record<string, string[]> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  return Object.values(value).every(
    (messages) => Array.isArray(messages) && messages.every((m) => typeof m === 'string'),
  );
}

/**
 * Normalizes an error response body into ProblemDetails. Falls back to a generic
 * problem when the body is missing or not Problem Details. The HTTP status always wins
 * over any `status` in the body.
 */
export function toProblemDetails(body: unknown, status: number, statusText = ''): ProblemDetails {
  const fallbackTitle = statusText || `Request failed with status ${status}`;
  if (typeof body !== 'object' || body === null) {
    return { type: 'about:blank', title: fallbackTitle, status };
  }
  const raw = body as Record<string, unknown>;
  return {
    type: typeof raw.type === 'string' ? raw.type : 'about:blank',
    title: typeof raw.title === 'string' && raw.title ? raw.title : fallbackTitle,
    status,
    traceId: typeof raw.traceId === 'string' ? raw.traceId : undefined,
    detail: typeof raw.detail === 'string' ? raw.detail : undefined,
    instance: typeof raw.instance === 'string' ? raw.instance : undefined,
    errors: isStringArrayRecord(raw.errors) ? raw.errors : undefined,
  };
}

/** Parses a `Retry-After` header (delta-seconds or HTTP date) into seconds. */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return undefined;
  return Math.max(0, Math.ceil((date - now) / 1000));
}
