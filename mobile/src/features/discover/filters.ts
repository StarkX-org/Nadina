import type { OrganizationKind, OrganizationListParams } from '@/api/types';

/** The API accepts a name search of 1 to 100 characters. */
export const SEARCH_MAX_LENGTH = 100;
export const SEARCH_DEBOUNCE_MS = 300;

export type OrganizationFilters = Omit<OrganizationListParams, 'cursor' | 'limit'>;

/**
 * Turns the raw search text and selected kind into API filters:
 * trims and caps the search, and leaves out `q` and `kind` when they are empty.
 */
export function buildOrganizationFilters(search: string, kind: OrganizationKind | null): OrganizationFilters {
  const filters: OrganizationFilters = {};
  const q = search.trim().slice(0, SEARCH_MAX_LENGTH);
  if (q) filters.q = q;
  if (kind) filters.kind = kind;
  return filters;
}

export const hasActiveFilters = (filters: OrganizationFilters) => !!filters.q || !!filters.kind;
