import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { StudentProfile } from '@/api/types';
import { nadinaApi } from '@/lib/dataSource';
import { profileKeys } from '@/features/profile/queries';

/** PUT /me/student-profile. Completes onboarding and refreshes /me. */
export function useSaveStudentProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (profile: StudentProfile) => nadinaApi.saveStudentProfile(profile),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.me() }),
  });
}
