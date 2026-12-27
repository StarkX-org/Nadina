import { router, Stack, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isApiError } from '@/api/errors';
import type { Organization } from '@/api/types';
import {
  Button,
  EmptyState,
  ErrorState,
  Icon,
  LoadingState,
  gradientEnd,
  gradientStart,
  useTheme,
} from '@/components/ui';
import { FollowButton } from '@/features/discover/components/FollowButton';
import { Notice } from '@/features/discover/components/Notice';
import { kindLabel } from '@/features/discover/components/OrganizationCard';
import { OrganizationAvatar } from '@/features/discover/components/OrganizationAvatar';
import { PublicationCard } from '@/features/discover/components/PublicationCard';
import { useOrganization, useOrganizationPosts } from '@/features/discover/queries';
import { useFollowBanner } from '@/features/discover/useFollowBanner';

const AVATAR_SIZE = 96;
const HEADER_HEIGHT = 132;

const isNotFound = (error: unknown) => isApiError(error) && error.status === 404;

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/discover');
}

export default function OrganizationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const organization = useOrganization(id);
  const posts = useOrganizationPosts(id);
  const followBanner = useFollowBanner();

  const org = organization.data;
  const postItems = org ? (posts.data?.pages.flatMap((page) => page.items) ?? []) : [];

  const header = (
    <View>
      <LinearGradient
        colors={theme.gradients.header}
        start={gradientStart}
        end={gradientEnd}
        style={{ height: HEADER_HEIGHT + insets.top, paddingTop: insets.top + theme.spacing.xs }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={goBack}
          style={({ pressed }) => [styles.back, { marginLeft: theme.spacing.sm, opacity: pressed ? 0.7 : 1 }]}
        >
          <Icon name="chevron-left" size={28} color={theme.colors.onPrimary} />
        </Pressable>
      </LinearGradient>
      {org ? (
        <OrganizationHeader
          organization={org}
          followBannerMessage={followBanner.message}
          onFollowResult={followBanner.onResult}
          onDismissBanner={followBanner.dismiss}
          refreshFailed={organization.isRefetchError}
          onRetryRefresh={() => organization.refetch()}
          retryingRefresh={organization.isRefetching}
        />
      ) : null}
      {org && postItems.length > 0 && posts.isRefetchError ? (
        <Notice
          message="Couldn't refresh updates."
          onRetry={() => posts.refetch()}
          retrying={posts.isRefetching}
          style={{ marginHorizontal: theme.spacing.md, marginBottom: theme.spacing.sm }}
        />
      ) : null}
    </View>
  );

  // Organization states first; once it has loaded, the posts' states.
  const renderEmpty = () => {
    if (organization.isPending) return <LoadingState message="Loading organization…" />;
    if (!org) {
      if (isNotFound(organization.error)) {
        return (
          <ErrorState
            title="Organization unavailable"
            error={organization.error}
            onRetry={goBack}
            retryLabel="Go back"
          />
        );
      }
      return (
        <ErrorState
          title="Couldn't load this organization"
          error={organization.error}
          onRetry={() => organization.refetch()}
          retrying={organization.isRefetching}
        />
      );
    }
    if (posts.isPending) return <LoadingState message="Loading updates…" />;
    if (posts.isError && !posts.data) {
      if (isNotFound(posts.error)) {
        return <ErrorState title="Updates unavailable" error={posts.error} onRetry={goBack} retryLabel="Go back" />;
      }
      return (
        <ErrorState
          title="Couldn't load updates"
          error={posts.error}
          onRetry={() => posts.refetch()}
          retrying={posts.isRefetching}
        />
      );
    }
    return (
      <EmptyState
        icon="file-text"
        title="No updates yet"
        message="New announcements and publications will appear here."
      />
    );
  };

  const footer = () => {
    if (postItems.length === 0) return null;
    if (posts.isFetchNextPageError) {
      return (
        <Notice
          message="Couldn't load more updates."
          onRetry={() => posts.fetchNextPage()}
          retrying={posts.isFetchingNextPage}
        />
      );
    }
    if (!posts.hasNextPage) return null;
    return (
      <Button
        label={posts.isFetchingNextPage ? 'Loading…' : 'Load more updates'}
        disabled={posts.isFetchingNextPage}
        onPress={() => posts.fetchNextPage()}
      />
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar style="light" />
      <FlatList
        data={postItems}
        keyExtractor={(post) => post.id}
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: theme.spacing.md }}>
            <PublicationCard
              publication={item}
              onPress={() => router.push({ pathname: '/posts/[id]', params: { id: item.id } })}
            />
          </View>
        )}
        ItemSeparatorComponent={() => <View style={{ height: theme.spacing.sm + 4 }} />}
        ListHeaderComponent={header}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={footer}
        ListFooterComponentStyle={{ marginTop: theme.spacing.md, paddingHorizontal: theme.spacing.md }}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + theme.spacing.lg }]}
      />
    </View>
  );
}

type OrganizationHeaderProps = {
  organization: Organization;
  followBannerMessage: string | null;
  onFollowResult: ReturnType<typeof useFollowBanner>['onResult'];
  onDismissBanner: () => void;
  refreshFailed: boolean;
  onRetryRefresh: () => void;
  retryingRefresh: boolean;
};

function OrganizationHeader({
  organization,
  followBannerMessage,
  onFollowResult,
  onDismissBanner,
  refreshFailed,
  onRetryRefresh,
  retryingRefresh,
}: OrganizationHeaderProps) {
  const theme = useTheme();
  return (
    <View style={{ paddingHorizontal: theme.spacing.md, gap: theme.spacing.sm, marginBottom: theme.spacing.md }}>
      <View style={[styles.avatarRow, { marginTop: -AVATAR_SIZE / 2 }]}>
        <OrganizationAvatar
          organization={organization}
          size={AVATAR_SIZE}
          style={[styles.avatarBorder, { borderColor: theme.colors.surface }]}
        />
        <FollowButton organization={organization} variant="primary" onResult={onFollowResult} />
      </View>
      {followBannerMessage ? <Notice message={followBannerMessage} onDismiss={onDismissBanner} /> : null}
      {refreshFailed ? (
        <Notice message="Couldn't refresh this organization." onRetry={onRetryRefresh} retrying={retryingRefresh} />
      ) : null}
      <View style={{ gap: 2, marginTop: theme.spacing.xs }}>
        <Text accessibilityRole="header" style={{ color: theme.colors.text, fontSize: 26, fontWeight: '700' }}>
          {organization.name}
        </Text>
        <Text style={{ color: theme.colors.primary, fontSize: theme.fontSize.md, fontWeight: '600' }}>
          {kindLabel(organization.kind)}
        </Text>
      </View>
      <Text style={{ color: theme.colors.text, fontSize: theme.fontSize.md, lineHeight: 23 }}>
        {organization.description || 'This organization has not added a description yet.'}
      </Text>
      <Text
        accessibilityRole="header"
        style={{ color: theme.colors.text, fontSize: theme.fontSize.lg, fontWeight: '700', marginTop: theme.spacing.md }}
      >
        Latest updates
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  avatarRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  avatarBorder: { borderWidth: 4 },
});
