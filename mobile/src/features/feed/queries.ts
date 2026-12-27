import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { Uuid } from '@/api/types';
import { nadinaApi } from '@/lib/dataSource';

export const feedKeys = {
  all: ['feed'] as const,
};

export const postKeys = {
  all: ['posts'] as const,
  detail: (id: Uuid) => [...postKeys.all, 'detail', id] as const,
};

/** GET /me/feed, cursor-paginated, newest first. Combine pages with `combinePages`. */
export function useFeed() {
  return useInfiniteQuery({
    queryKey: feedKeys.all,
    queryFn: ({ pageParam, signal }) => nadinaApi.getFeed({ cursor: pageParam }, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}

/** GET /posts/{id}: one visible publication. */
export function usePost(id: Uuid) {
  return useQuery({
    queryKey: postKeys.detail(id),
    queryFn: ({ signal }) => nadinaApi.getPost(id, signal),
    enabled: !!id,
  });
}
