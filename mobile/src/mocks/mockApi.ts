import { ApiError } from '@/api/errors';
import type { NadinaApi } from '@/api/nadinaApi';
import type { Organization, Page, PageParams, Publication, StudentProfile } from '@/api/types';
import { mockMe, mockOrganizations, mockPublications } from './fixtures';

/**
 * In-memory implementation of NadinaApi for development without a backend.
 * It never touches the network or the real API client. Enable it with
 * EXPO_PUBLIC_USE_MOCKS=true (see src/lib/dataSource.ts).
 */

const LATENCY_MS = 300;

/** Deep copy so callers can never mutate the in-memory store. */
const clone = <T>(value: T): T => (value === undefined ? value : JSON.parse(JSON.stringify(value)));

// Mutable copies so follows and profile edits persist for the session.
let me = clone(mockMe);
const organizations = clone(mockOrganizations);
const publications = clone(mockPublications);

function delay<T>(value: T, signal?: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(clone(value)), LATENCY_MS);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      const error = new Error('Aborted');
      error.name = 'AbortError';
      reject(error);
    });
  });
}

function notFound(path: string): ApiError {
  return new ApiError(
    { type: 'about:blank', title: 'Not Found', status: 404, traceId: 'mock-trace-id' },
    { method: 'GET', path },
  );
}

/** Simple offset cursor; real cursors are opaque strings from the server. */
function paginate<T>(items: T[], params: PageParams = {}): Page<T> {
  const limit = Math.min(Math.max(params.limit ?? 20, 1), 50);
  const start = params.cursor ? Number(params.cursor) || 0 : 0;
  const end = start + limit;
  return { items: items.slice(start, end), nextCursor: end < items.length ? String(end) : null };
}

const byPublishedDesc = (a: Publication, b: Publication) =>
  b.publishedAt.localeCompare(a.publishedAt) || b.id.localeCompare(a.id);

const findOrganization = (id: string): Organization | undefined =>
  organizations.find((org) => org.id === id);

export const mockNadinaApi: NadinaApi = {
  getMe: (signal) => delay(me, signal),

  saveStudentProfile: (profile: StudentProfile) => {
    me = { ...me, studentProfile: { ...profile } };
    return delay(profile);
  },

  listOrganizations: (params = {}, signal) => {
    const q = params.q?.toLowerCase();
    const filtered = organizations
      .filter((org) => (!q || org.name.toLowerCase().includes(q)) && (!params.kind || org.kind === params.kind))
      .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
    return delay(paginate(filtered, params), signal);
  },

  getOrganization: (id, signal) => {
    const org = findOrganization(id);
    return org ? delay(org, signal) : Promise.reject(notFound(`/organizations/${id}`));
  },

  listOrganizationPosts: (id, params, signal) => {
    if (!findOrganization(id)) return Promise.reject(notFound(`/organizations/${id}/posts`));
    const posts = publications.filter((p) => p.organizationId === id).sort(byPublishedDesc);
    return delay(paginate(posts, params), signal);
  },

  getPost: (id, signal) => {
    const post = publications.find((p) => p.id === id && p.visibility === 'published');
    return post ? delay(post, signal) : Promise.reject(notFound(`/posts/${id}`));
  },

  followOrganization: (id) => {
    const org = findOrganization(id);
    if (!org) return Promise.reject(notFound(`/me/follows/${id}`));
    org.isFollowed = true;
    return delay(undefined);
  },

  unfollowOrganization: (id) => {
    const org = findOrganization(id);
    if (org) org.isFollowed = false;
    return delay(undefined);
  },

  getFeed: (params, signal) => {
    const followed = new Set(organizations.filter((o) => o.isFollowed).map((o) => o.id));
    const feed = publications.filter((p) => followed.has(p.organizationId)).sort(byPublishedDesc);
    return delay(paginate(feed, params), signal);
  },
};
