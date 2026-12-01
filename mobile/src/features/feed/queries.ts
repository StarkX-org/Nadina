import { useInfiniteQuery } from '@tanstack/react-query';
import { nadinaApi } from '@/lib/dataSource';

export const feedKeys = {
  all: ['feed'] as const,
};

/** GET /me/feed, cursor-paginated, newest first. */
export function useFeed() {
  return useInfiniteQuery({
    queryKey: feedKeys.all,
    queryFn: ({ pageParam, signal }) => nadinaApi.getFeed({ cursor: pageParam }, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}
