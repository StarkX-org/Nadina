import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button, EmptyState, ErrorState, LoadingState, Screen, useTheme } from '@/components/ui';
import { useOrganization, useOrganizationPosts, useSetFollowing } from '@/features/discover/queries';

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
        title="Couldn't load this organization"
        error={organization.error}
        onRetry={() => organization.refetch()}
        retrying={organization.isRefetching}
      />
    );
  }

  const org = organization.data;
  const postItems = posts.data?.pages.flatMap((page) => page.items) ?? [];
  const follow = () => setFollowing.mutate(!org.isFollowed);

  return (
    <Screen>
      <Stack.Screen options={{ title: org.name }} />
      <View style={[styles.hero, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: theme.radius.md, padding: theme.spacing.lg, gap: theme.spacing.sm }]}>
        <Text style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm, textTransform: 'capitalize' }}>
          {org.kind}
        </Text>
        <Text accessibilityRole="header" style={{ color: theme.colors.text, fontSize: theme.fontSize.xl, fontWeight: '700' }}>
          {org.name}
        </Text>
        <Text style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.md, lineHeight: 23 }}>
          {org.description || 'This organization has not added a description yet.'}
        </Text>
        <Button
          label={setFollowing.isPending ? 'Please wait…' : org.isFollowed ? 'Following · Unfollow' : 'Follow organization'}
          disabled={setFollowing.isPending}
          onPress={follow}
        />
        {setFollowing.isError ? (
          <ErrorState
            title="Couldn't update follow status"
            error={setFollowing.error}
            onRetry={follow}
          />
        ) : null}
      </View>

      <View style={styles.sectionHeader}>
        <Text style={{ color: theme.colors.text, fontSize: theme.fontSize.lg, fontWeight: '700' }}>Latest updates</Text>
        <Text style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm }}>{postItems.length} loaded</Text>
      </View>

      {posts.isPending ? <LoadingState /> : null}
      {posts.isError ? (
        <ErrorState
          title="Couldn't load organization updates"
          error={posts.error}
          onRetry={() => posts.refetch()}
          retrying={posts.isRefetching}
        />
      ) : null}
      {!posts.isPending && !posts.isError && postItems.length === 0 ? (
        <EmptyState title="No updates yet" message="New announcements and publications will appear here." />
      ) : null}
      {postItems.map((post) => (
        <View key={post.id} style={[styles.post, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: theme.radius.md, padding: theme.spacing.md, gap: theme.spacing.xs }]}>
          <Text style={{ color: theme.colors.primary, fontSize: theme.fontSize.sm, fontWeight: '600', textTransform: 'capitalize' }}>
            {post.category}
          </Text>
          <Text style={{ color: theme.colors.text, fontSize: theme.fontSize.md, fontWeight: '700' }}>{post.title}</Text>
          <Text style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm, lineHeight: 21 }}>{post.body}</Text>
          <Text style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm }}>
            {new Date(post.publishedAt).toLocaleDateString()}
          </Text>
        </View>
      ))}
      {posts.hasNextPage ? (
        <Button label={posts.isFetchingNextPage ? 'Loading…' : 'Load more updates'} disabled={posts.isFetchingNextPage} onPress={() => posts.fetchNextPage()} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderWidth: 1 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  post: { borderWidth: 1 },
});
