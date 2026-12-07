import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button, EmptyState, ErrorState, LoadingState, Screen, useTheme } from '@/components/ui';
import { useOrganizations } from '@/features/discover/queries';

export default function DiscoverScreen() {
  const theme = useTheme();
  const organizations = useOrganizations();

  if (organizations.isPending) return <LoadingState />;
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

  const items = organizations.data.pages.flatMap((page) => page.items);
  if (items.length === 0) {
    return <EmptyState title="No organizations found" message="There are no approved organizations to discover right now. Please check back later." />;
  }

  return (
    <Screen title="Discover organizations">
      <Text style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm }}>
        Explore companies and university teams to find opportunities and updates.
      </Text>
      {items.map((org) => (
        <Link
          key={org.id}
          href={{ pathname: '/organizations/[id]', params: { id: org.id } }}
          style={{ textDecorationLine: 'none' }}
        >
          <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: theme.radius.md, padding: theme.spacing.md, gap: theme.spacing.sm }]}>
            <View style={styles.cardHeader}>
              <Text style={{ color: theme.colors.primary, fontSize: theme.fontSize.sm, fontWeight: '600', textTransform: 'capitalize' }}>
                {org.kind}
              </Text>
              <Text style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm }}>
                {org.isFollowed ? 'Following' : 'Discover'}
              </Text>
            </View>
            <Text style={{ color: theme.colors.text, fontSize: theme.fontSize.lg, fontWeight: '700' }}>{org.name}</Text>
            <Text numberOfLines={3} style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm, lineHeight: 21 }}>
              {org.description || 'Learn more about this organization and its latest updates.'}
            </Text>
            <Text style={{ color: theme.colors.primary, fontSize: theme.fontSize.sm, fontWeight: '600' }}>View organization →</Text>
          </View>
        </Link>
      ))}
      {organizations.hasNextPage ? (
        <Button
          label={organizations.isFetchingNextPage ? 'Loading…' : 'Load more organizations'}
          disabled={organizations.isFetchingNextPage}
          onPress={() => organizations.fetchNextPage()}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
