import { Stack, useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { Button, ErrorState, LoadingState, Screen, useTheme } from '@/components/ui';
import { useOrganization, useOrganizationPosts, useSetFollowing } from '@/features/discover/queries';

/** Placeholder: organization details, follow button and its posts. */
export default function OrganizationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const organization = useOrganization(id);
  const posts = useOrganizationPosts(id);
  const setFollowing = useSetFollowing(id);

  if (organization.isPending) return <LoadingState />;
  if (organization.isError) {
    return (
      <ErrorState
        error={organization.error}
        onRetry={() => organization.refetch()}
        retrying={organization.isRefetching}
      />
    );
  }

  const org = organization.data;
  const postItems = posts.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Screen title={org.name}>
      <Stack.Screen options={{ title: org.name }} />
      <Text style={{ color: theme.colors.textMuted }}>{org.description ?? 'No description.'}</Text>
      <Button
        label={org.isFollowed ? 'Unfollow' : 'Follow'}
        disabled={setFollowing.isPending}
        onPress={() => setFollowing.mutate(!org.isFollowed)}
      />
      <Text style={{ color: theme.colors.text, fontWeight: '600' }}>Posts</Text>
      {posts.isPending ? <Text style={{ color: theme.colors.textMuted }}>Loading posts…</Text> : null}
      {postItems.map((post) => (
        <Text key={post.id} style={{ color: theme.colors.text }}>
          [{post.category}] {post.title}
        </Text>
      ))}
    </Screen>
  );
}
