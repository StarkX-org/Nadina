import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { ApiError } from '@/api/errors';
import type { Organization, Page, Publication } from '@/api/types';

/** A query client with retries off so failures show at once. */
export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

export async function renderWithClient(ui: ReactElement, client = createTestQueryClient()) {
  const result = await render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
  return { ...result, client };
}

export function makeOrganization(overrides: Partial<Organization> = {}): Organization {
  return { id: 'org-1', kind: 'team', name: 'StarkX', description: 'Student software team', isFollowed: false, ...overrides };
}

export function makePublication(overrides: Partial<Publication> = {}): Publication {
  return {
    id: 'pub-1',
    organizationId: 'org-1',
    category: 'event',
    title: 'Open day',
    body: 'Meet the team.',
    externalUrl: null,
    visibility: 'published',
    publishedAt: '2026-11-25T13:00:00Z',
    ...overrides,
  };
}

export const page = <T,>(items: T[], nextCursor: string | null = null): Page<T> => ({ items, nextCursor });

export const notFoundError = () =>
  new ApiError({ type: 'about:blank', title: 'Not Found', status: 404, traceId: 'test' }, { method: 'GET', path: '/test' });

/** A promise with its resolve and reject exposed, to control when a request finishes. */
export function deferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
