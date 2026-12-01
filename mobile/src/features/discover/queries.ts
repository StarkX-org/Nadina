import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { OrganizationListParams, Uuid } from '@/api/types';
import { nadinaApi } from '@/lib/dataSource';
import { feedKeys } from '@/features/feed/queries';

type OrganizationFilters = Omit<OrganizationListParams, 'cursor'>;

export const organizationKeys = {
  all: ['organizations'] as const,
  list: (filters: OrganizationFilters) => [...organizationKeys.all, 'list', filters] as const,
  detail: (id: Uuid) => [...organizationKeys.all, 'detail', id] as const,
  posts: (id: Uuid) => [...organizationKeys.all, 'detail', id, 'posts'] as const,
};

/** GET /organizations, sorted by name. */
export function useOrganizations(filters: OrganizationFilters = {}) {
  return useInfiniteQuery({
    queryKey: organizationKeys.list(filters),
    queryFn: ({ pageParam, signal }) =>
      nadinaApi.listOrganizations({ ...filters, cursor: pageParam }, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}

/** GET /organizations/{id} */
export function useOrganization(id: Uuid) {
  return useQuery({
    queryKey: organizationKeys.detail(id),
    queryFn: ({ signal }) => nadinaApi.getOrganization(id, signal),
    enabled: !!id,
  });
}

/** GET /organizations/{id}/posts */
export function useOrganizationPosts(id: Uuid) {
  return useInfiniteQuery({
    queryKey: organizationKeys.posts(id),
    queryFn: ({ pageParam, signal }) =>
      nadinaApi.listOrganizationPosts(id, { cursor: pageParam }, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: !!id,
  });
}

/** PUT or DELETE /me/follows/{organizationId}. Both are idempotent, so network failures retry. */
export function useSetFollowing(id: Uuid) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (follow: boolean) =>
      follow ? nadinaApi.followOrganization(id) : nadinaApi.unfollowOrganization(id),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: organizationKeys.all }),
        queryClient.invalidateQueries({ queryKey: feedKeys.all }),
      ]),
  });
}
