import { QueryClient } from '@tanstack/react-query';
import { NetworkError, type HttpMethod } from '@/api/errors';

/**
 * Retry policy from docs/API_CONTRACT.md ("Errors and retries"):
 * - retry network failures (no HTTP response) for GET, PUT and DELETE only;
 * - never retry POST (publishing uses an Idempotency-Key and is retried explicitly);
 * - never retry HTTP error responses (4xx, and 5xx as well; the user can retry from the UI).
 */
export const RETRYABLE_METHODS: ReadonlySet<HttpMethod> = new Set(['GET', 'PUT', 'DELETE']);
export const MAX_RETRIES = 2;

/** TanStack Query `retry` callback. `failureCount` is 0 on the first failure. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRIES) return false;
  return error instanceof NetworkError && RETRYABLE_METHODS.has(error.method);
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetry,
        staleTime: 30_000,
      },
      mutations: {
        retry: shouldRetry,
      },
    },
  });
}
