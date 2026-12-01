import { router } from 'expo-router';
import { Text } from 'react-native';
import { Button, EmptyState, ErrorState, LoadingState, Screen, useTheme } from '@/components/ui';
import { useFeed } from '@/features/feed/queries';

/** Placeholder: followed feed. Real list UI comes with the Figma designs. */
export default function FeedScreen() {
  const theme = useTheme();
  const feed = useFeed();

  if (feed.isPending) return <LoadingState />;
  if (feed.isError) {
    return <ErrorState error={feed.error} onRetry={() => feed.refetch()} retrying={feed.isRefetching} />;
  }

  const items = feed.data.pages.flatMap((page) => page.items);
  if (items.length === 0) {
    return (
      <EmptyState
        title="Your feed is empty"
        message="Follow companies and teams to see their updates here."
        action={<Button label="Discover organizations" onPress={() => router.navigate('/discover')} />}
      />
    );
  }

  return (
    <Screen title="Feed">
      {items.map((item) => (
        <Text key={item.id} style={{ color: theme.colors.text }}>
          [{item.category}] {item.title}
        </Text>
      ))}
    </Screen>
  );
}
