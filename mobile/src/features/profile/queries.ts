import { useQuery } from '@tanstack/react-query';
import { nadinaApi } from '@/lib/dataSource';

export const profileKeys = {
  all: ['profile'] as const,
  me: () => [...profileKeys.all, 'me'] as const,
};

/** GET /me: account role and student profile (null until onboarding is done). */
export function useMe() {
  return useQuery({
    queryKey: profileKeys.me(),
    queryFn: ({ signal }) => nadinaApi.getMe(signal),
  });
}
