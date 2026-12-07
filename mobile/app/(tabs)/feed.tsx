import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button, EmptyState, ErrorState, LoadingState, Screen, useTheme } from '@/components/ui';
import { useFeed } from '@/features/feed/queries';

export default function FeedScreen() {
  const theme = useTheme();
  const feed = useFeed();

  if (feed.isPending) return <LoadingState />;
  if (feed.isError) {
    return (
      <ErrorState
        title="Couldn't load your feed"
        error={feed.error}
        onRetry={() => feed.refetch()}
        retrying={feed.isRefetching}
      />
    );
  }

  const items = feed.data.pages.flatMap((page) => page.items);
  if (items.length === 0) {
    return (
      <EmptyState
        title="Your feed is empty"
        message="Follow companies and university teams to see their announcements, courses, events, and updates here."
        action={<Button label="Discover organizations" onPress={() => router.navigate('/discover')} />}
      />
    );
  }

  return (
    <Screen title="Your feed">
      <Text style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm }}>
        The latest updates from organizations you follow.
      </Text>
      {items.map((item) => (
        <View key={item.id} style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: theme.radius.md, padding: theme.spacing.md, gap: theme.spacing.sm }]}>
          <Text style={{ color: theme.colors.primary, fontSize: theme.fontSize.sm, fontWeight: '600', textTransform: 'capitalize' }}>
            {item.category}
          </Text>
          <Text style={{ color: theme.colors.text, fontSize: theme.fontSize.lg, fontWeight: '700' }}>{item.title}</Text>
          <Text style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm, lineHeight: 22 }}>{item.body}</Text>
          <Text style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm }}>
            {new Date(item.publishedAt).toLocaleDateString()}
          </Text>
        </View>
      ))}
      {feed.hasNextPage ? (
        <Button label={feed.isFetchingNextPage ? 'Loading…' : 'Load more updates'} disabled={feed.isFetchingNextPage} onPress={() => feed.fetchNextPage()} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
});
