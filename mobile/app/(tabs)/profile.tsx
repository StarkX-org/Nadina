import { router } from 'expo-router';
import { Text } from 'react-native';
import { Button, ErrorState, LoadingState, Screen, useTheme } from '@/components/ui';
import { useMe } from '@/features/profile/queries';

/** Placeholder: the signed-in student's profile. */
export default function ProfileScreen() {
  const theme = useTheme();
  const me = useMe();

  if (me.isPending) return <LoadingState />;
  if (me.isError) {
    return <ErrorState error={me.error} onRetry={() => me.refetch()} retrying={me.isRefetching} />;
  }

  const profile = me.data.studentProfile;
  return (
    <Screen title="Profile">
      <Text style={{ color: theme.colors.text }}>Role: {me.data.role}</Text>
      <Text style={{ color: theme.colors.text }}>
        {profile ? `${profile.displayName} · ${profile.university}` : 'Profile not set up yet.'}
      </Text>
      <Button label="Edit profile" onPress={() => router.push('/profile-setup')} />
    </Screen>
  );
}
