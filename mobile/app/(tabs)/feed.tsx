import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, EmptyState, ErrorState, LoadingState, useTheme } from '@/components/ui';
import { Notice } from '@/features/discover/components/Notice';
import { combinePages } from '@/features/feed/combinePages';
import { FeedPostCard } from '@/features/feed/components/FeedPostCard';
import { useFeed } from '@/features/feed/queries';

/** Room for the raised Discover button, which overlaps the bottom of the list. */
const TAB_BAR_OVERLAP = 40;

export default function FeedScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const feed = useFeed();
  const items = useMemo(() => combinePages(feed.data?.pages), [feed.data]);

  // Only a pull shows the spinner; background refreshes stay silent.
  const [pulling, setPulling] = useState(false);
  const { refetch } = feed;
  const onPullToRefresh = useCallback(async () => {
    setPulling(true);
    try {
      await refetch();
    } finally {
      setPulling(false);
    }
  }, [refetch]);

  const openPost = (id: string) => router.push({ pathname: '/posts/[id]', params: { id } });

  const header = (
    <View style={{ gap: theme.spacing.sm, marginBottom: theme.spacing.md }}>
      <Text accessibilityRole="header" style={{ color: theme.colors.text, fontSize: 30, fontWeight: '800' }}>
        Nadina
      </Text>
      <Text accessibilityRole="header" style={{ color: theme.colors.text, fontSize: theme.fontSize.lg, fontWeight: '700' }}>
        From organizations you follow
      </Text>
      {items.length > 0 && feed.isRefetchError ? (
        <Notice message="Couldn't refresh your feed." onRetry={() => feed.refetch()} retrying={feed.isRefetching} />
      ) : null}
    </View>
  );

  const renderEmpty = () => {
    if (feed.isPending) return <LoadingState message="Loading your feed…" />;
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
    return (
      <EmptyState
        icon="inbox"
        title="Your feed is quiet"
        message="Follow a few organizations to see their posts."
        action={<Button label="Discover organizations" icon="compass" onPress={() => router.navigate('/discover')} />}
      />
    );
  };

  const footer = () => {
    if (items.length === 0) return null;
    if (feed.isFetchNextPageError) {
      return (
        <Notice
          message="Couldn't load more updates."
          onRetry={() => feed.fetchNextPage()}
          retrying={feed.isFetchingNextPage}
        />
      );
    }
    if (!feed.hasNextPage) return null;
    return (
      <Button
        label={feed.isFetchingNextPage ? 'Loading…' : 'Load more updates'}
        disabled={feed.isFetchingNextPage}
        onPress={() => feed.fetchNextPage()}
      />
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background, paddingTop: insets.top }]}>
      <Tabs.Screen options={{ headerShown: false }} />
      <FlatList
        testID="feed-list"
        data={items}
        keyExtractor={(post) => post.id}
        renderItem={({ item }) => <FeedPostCard publication={item} onPress={() => openPost(item.id)} />}
        ItemSeparatorComponent={() => <View style={{ height: theme.spacing.sm + 4 }} />}
        ListHeaderComponent={header}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={footer}
        ListFooterComponentStyle={{ marginTop: theme.spacing.md }}
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            onRefresh={onPullToRefresh}
            colors={[theme.colors.primary]}
            tintColor={theme.colors.primary}
          />
        }
        contentContainerStyle={[
          styles.content,
          { padding: theme.spacing.md, paddingBottom: theme.spacing.md + TAB_BAR_OVERLAP },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1 },
});
