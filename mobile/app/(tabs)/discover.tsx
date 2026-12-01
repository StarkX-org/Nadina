import { Link } from 'expo-router';
import { EmptyState, ErrorState, LoadingState, Screen, useTheme } from '@/components/ui';
import { useOrganizations } from '@/features/discover/queries';

/** Placeholder: organization directory. Search and filters come later. */
export default function DiscoverScreen() {
  const theme = useTheme();
  const organizations = useOrganizations();

  if (organizations.isPending) return <LoadingState />;
  if (organizations.isError) {
    return (
      <ErrorState
        error={organizations.error}
        onRetry={() => organizations.refetch()}
        retrying={organizations.isRefetching}
      />
    );
  }

  const items = organizations.data.pages.flatMap((page) => page.items);
  if (items.length === 0) return <EmptyState title="No organizations yet" />;

  return (
    <Screen title="Discover">
      {items.map((org) => (
        <Link
          key={org.id}
          href={{ pathname: '/organizations/[id]', params: { id: org.id } }}
          style={{ color: theme.colors.primary, fontSize: theme.fontSize.md }}
        >
          {org.name} ({org.kind})
        </Link>
      ))}
    </Screen>
  );
}
