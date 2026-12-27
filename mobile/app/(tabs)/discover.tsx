import { Tabs } from 'expo-router/js-tabs';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { OrganizationKind } from '@/api/types';
import { Button, EmptyState, ErrorState, LoadingState, useTheme } from '@/components/ui';
import { KindTiles } from '@/features/discover/components/KindTiles';
import { Notice } from '@/features/discover/components/Notice';
import { OrganizationCard } from '@/features/discover/components/OrganizationCard';
import { SearchField } from '@/features/discover/components/SearchField';
import { buildOrganizationFilters, hasActiveFilters, SEARCH_DEBOUNCE_MS } from '@/features/discover/filters';
import { useOrganizations } from '@/features/discover/queries';
import { useFollowBanner } from '@/features/discover/useFollowBanner';
import { useDebouncedState } from '@/hooks/useDebouncedState';

/** Room for the raised Discover button, which overlaps the bottom of the list. */
const TAB_BAR_OVERLAP = 40;

export default function DiscoverScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const search = useDebouncedState('', SEARCH_DEBOUNCE_MS);
  const [kind, setKind] = useState<OrganizationKind | null>(null);
  const followBanner = useFollowBanner();

  const filters = useMemo(() => buildOrganizationFilters(search.debounced, kind), [search.debounced, kind]);
  const filtered = hasActiveFilters(filters);
  const organizations = useOrganizations(filters);
  const items = useMemo(() => organizations.data?.pages.flatMap((page) => page.items) ?? [], [organizations.data]);

  const clearFilters = () => {
    search.reset('');
    setKind(null);
  };

  // Shown in the list area only. The search field and tiles above it never unmount,
  // so they keep focus while results load, fail or come back empty.
  const renderEmpty = () => {
    if (organizations.isPending) return <LoadingState message="Loading organizations…" />;
    if (organizations.isError) {
      return (
        <ErrorState
          title="Couldn't load organizations"
          error={organizations.error}
          onRetry={() => organizations.refetch()}
          retrying={organizations.isRefetching}
        />
      );
    }
    if (filtered) {
      return (
        <EmptyState
          title="No organizations found"
          message="Try a different filter or search term."
          action={<Button label="Clear filters" icon="refresh-cw" onPress={clearFilters} />}
        />
      );
    }
    return (
      <EmptyState
        title="No organizations found"
        message="There are no approved organizations to discover right now. Please check back later."
      />
    );
  };

  const header =
    items.length > 0 && organizations.isRefetchError ? (
      <Notice
        message="Couldn't refresh organizations."
        onRetry={() => organizations.refetch()}
        retrying={organizations.isRefetching}
        style={{ marginBottom: theme.spacing.sm }}
      />
    ) : undefined;

  const footer = () => {
    if (items.length === 0) return null;
    if (organizations.isFetchNextPageError) {
      return (
        <Notice
          message="Couldn't load more organizations."
          onRetry={() => organizations.fetchNextPage()}
          retrying={organizations.isFetchingNextPage}
        />
      );
    }
    if (!organizations.hasNextPage) return null;
    return (
      <Button
        label={organizations.isFetchingNextPage ? 'Loading…' : 'Load more organizations'}
        disabled={organizations.isFetchingNextPage}
        onPress={() => organizations.fetchNextPage()}
      />
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background, paddingTop: insets.top }]}>
      <Tabs.Screen options={{ headerShown: false }} />
      <View style={{ paddingHorizontal: theme.spacing.md, paddingTop: theme.spacing.sm, gap: theme.spacing.md }}>
        <SearchField value={search.value} onChangeText={search.setValue} placeholder="Search companies and teams" />
        <KindTiles selected={kind} onChange={setKind} />
        {followBanner.message ? <Notice message={followBanner.message} onDismiss={followBanner.dismiss} /> : null}
      </View>
      <FlatList
        data={items}
        keyExtractor={(org) => org.id}
        renderItem={({ item }) => <OrganizationCard organization={item} onFollowResult={followBanner.onResult} />}
        ItemSeparatorComponent={() => <View style={{ height: theme.spacing.sm + 4 }} />}
        ListHeaderComponent={header}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={footer}
        ListFooterComponentStyle={{ marginTop: theme.spacing.md }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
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
