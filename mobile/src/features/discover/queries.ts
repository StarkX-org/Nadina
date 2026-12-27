import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import type { Organization, OrganizationListParams, Page, Uuid } from '@/api/types';
import { nadinaApi } from '@/lib/dataSource';
import { feedKeys } from '@/features/feed/queries';

type OrganizationFilters = Omit<OrganizationListParams, 'cursor'>;

export const organizationKeys = {
  all: ['organizations'] as const,
  lists: () => [...organizationKeys.all, 'list'] as const,
  list: (filters: OrganizationFilters) => [...organizationKeys.lists(), filters] as const,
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

/** Sets `isFollowed` on one organization wherever it is cached: its detail and every directory page. */
function setCachedIsFollowed(queryClient: QueryClient, id: Uuid, isFollowed: boolean) {
  queryClient.setQueryData<Organization>(organizationKeys.detail(id), (org) => (org ? { ...org, isFollowed } : org));
  queryClient.setQueriesData<InfiniteData<Page<Organization>>>({ queryKey: organizationKeys.lists() }, (data) =>
    data
      ? {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.map((org) => (org.id === id ? { ...org, isFollowed } : org)),
          })),
        }
      : data,
  );
}

/**
 * PUT or DELETE /me/follows/{organizationId}. Both are idempotent, so network failures retry.
 * No optimistic update: the cache changes only after the server confirms, then organizations
 * and the feed refresh in the background. On failure nothing changes.
 */
export function useSetFollowing(id: Uuid) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (follow: boolean) =>
      follow ? nadinaApi.followOrganization(id) : nadinaApi.unfollowOrganization(id),
    onSuccess: (_data, follow) => {
      setCachedIsFollowed(queryClient, id, follow);
      void queryClient.invalidateQueries({ queryKey: organizationKeys.all });
      void queryClient.invalidateQueries({ queryKey: feedKeys.all });
    },
  });
}
