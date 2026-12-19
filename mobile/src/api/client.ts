import { getAccessToken } from './auth';
import { ApiError, HttpMethod, NetworkError, parseRetryAfter, toProblemDetails } from './errors';
import { getApiBaseUrl } from '@/lib/env';

/** Every product route is relative to this path (docs/API_CONTRACT.md). */
export const API_BASE_PATH = '/api/v1';

export type QueryValue = string | number | boolean | null | undefined;

export type RequestOptions = {
  method?: HttpMethod;
  /** Query string parameters; null/undefined values are skipped. */
  query?: Record<string, QueryValue>;
  /** JSON request body. GET requests must not have one. */
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
};

export type ApiClientConfig = {
  /** API host without `/api/v1`, resolved lazily so mocks can run without it. */
  baseUrl: string | (() => string);
  /** Returns the bearer token, or null to send no Authorization header. */
  getAccessToken?: () => Promise<string | null>;
  fetchFn?: typeof fetch;
};

export type ApiClient = {
  request<T>(path: string, options?: RequestOptions): Promise<T>;
  get<T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<T>;
  post<T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<T>;
  put<T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<T>;
  patch<T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<T>;
  delete<T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<T>;
};

function buildUrl(baseUrl: string, path: string, query?: Record<string, QueryValue>): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  let url = `${baseUrl.replace(/\/+$/, '')}${API_BASE_PATH}${normalizedPath}`;
  if (query) {
    const params = Object.entries(query)
      .filter((entry): entry is [string, string | number | boolean] => entry[1] != null)
      .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
    if (params.length > 0) url += `?${params.join('&')}`;
  }
  return url;
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function createApiClient(config: ApiClientConfig): ApiClient {
  const fetchFn = config.fetchFn ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const resolveBaseUrl = () =>
    typeof config.baseUrl === 'function' ? config.baseUrl() : config.baseUrl;

  async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const method = options.method ?? 'GET';
    const requestInfo = { method, path };

    const headers: Record<string, string> = {
      Accept: 'application/json, application/problem+json',
      ...options.headers,
    };
    const hasBody = options.body !== undefined;
    if (hasBody) headers['Content-Type'] = 'application/json';

    const token = config.getAccessToken ? await config.getAccessToken() : null;
    if (token) headers.Authorization = `Bearer ${token}`;

    let response: Response;
    try {
      response = await fetchFn(buildUrl(resolveBaseUrl(), path, options.query), {
        method,
        headers,
        body: hasBody ? JSON.stringify(options.body) : undefined,
        signal: options.signal,
      });
    } catch (error) {
      // Let cancellations propagate untouched so TanStack Query can handle them.
      if (isAbortError(error)) throw error;
      throw new NetworkError(requestInfo, error);
    }

    if (!response.ok) {
      const body = await readJson(response);
      throw new ApiError(toProblemDetails(body, response.status, response.statusText), requestInfo, {
        retryAfterSeconds: parseRetryAfter(response.headers.get('Retry-After')),
      });
    }

    if (response.status === 204) return undefined as T;
    return (await readJson(response)) as T;
  }

  return {
    request,
    get: (path, options) => request(path, { ...options, method: 'GET' }),
    post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
    put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
    patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
    delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
  };
}

/** Shared client for the Nadina API, configured from EXPO_PUBLIC_API_BASE_URL. */
export const apiClient = createApiClient({
  baseUrl: getApiBaseUrl,
  getAccessToken,
});
