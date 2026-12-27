import * as Linking from 'expo-linking';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isApiError } from '@/api/errors';
import type { Organization, Publication } from '@/api/types';
import { Button, ErrorState, Icon, LoadingState, gradientEnd, gradientStart, useTheme } from '@/components/ui';
import { FollowButton } from '@/features/discover/components/FollowButton';
import { Notice } from '@/features/discover/components/Notice';
import { OrganizationAvatar } from '@/features/discover/components/OrganizationAvatar';
import { kindLabel } from '@/features/discover/components/OrganizationCard';
import { categoryLabel, formatPublishedDate } from '@/features/discover/components/PublicationCard';
import { useOrganization } from '@/features/discover/queries';
import { useFollowBanner } from '@/features/discover/useFollowBanner';
import { isHttpsUrl } from '@/features/feed/links';
import { usePost } from '@/features/feed/queries';

const HEADER_HEIGHT = 120;
const SHEET_OVERLAP = 28;

const isNotFound = (error: unknown) => isApiError(error) && error.status === 404;

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/feed');
}

export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const post = usePost(id);
  const [linkFailed, setLinkFailed] = useState(false);

  const publication = post.data;
  const link = isHttpsUrl(publication?.externalUrl) ? publication.externalUrl.trim() : null;

  const openLink = async () => {
    if (!link) return;
    setLinkFailed(false);
    try {
      await Linking.openURL(link);
    } catch {
      setLinkFailed(true);
    }
  };

  let body: ReactNode;
  if (post.isPending) {
    body = <LoadingState message="Loading post…" />;
  } else if (!publication) {
    body = isNotFound(post.error) ? (
      <ErrorState title="Post unavailable" error={post.error} onRetry={goBack} retryLabel="Go back" />
    ) : (
      <ErrorState
        title="Couldn't load this post"
        error={post.error}
        onRetry={() => post.refetch()}
        retrying={post.isRefetching}
      />
    );
  } else {
    body = (
      <PostSheet
        publication={publication}
        refreshFailed={post.isRefetchError}
        onRetryRefresh={() => post.refetch()}
        retryingRefresh={post.isRefetching}
      />
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: link ? theme.spacing.md : insets.bottom + theme.spacing.lg }]}>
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
        <View style={[styles.sheetArea, { marginTop: -SHEET_OVERLAP }]}>{body}</View>
      </ScrollView>
      {link ? (
        <View
          style={{
            paddingHorizontal: theme.spacing.md,
            paddingTop: theme.spacing.sm,
            paddingBottom: insets.bottom + theme.spacing.md,
            gap: theme.spacing.sm,
            backgroundColor: theme.colors.background,
          }}
        >
          {linkFailed ? (
            <Notice message="Couldn't open the link." onDismiss={() => setLinkFailed(false)} />
          ) : null}
          <Button label="Open link" icon="external-link" onPress={openLink} accessibilityLabel={`Open link: ${link}`} />
        </View>
      ) : null}
    </View>
  );
}

type PostSheetProps = {
  publication: Publication;
  refreshFailed: boolean;
  onRetryRefresh: () => void;
  retryingRefresh: boolean;
};

/** White rounded sheet with the publication. The organization row hides if it can't load. */
function PostSheet({ publication, refreshFailed, onRetryRefresh, retryingRefresh }: PostSheetProps) {
  const theme = useTheme();
  const organization = useOrganization(publication.organizationId);
  const followBanner = useFollowBanner();

  return (
    <View
      style={[
        styles.sheet,
        {
          backgroundColor: theme.colors.surface,
          borderTopLeftRadius: theme.radius.md + 8,
          borderTopRightRadius: theme.radius.md + 8,
          padding: theme.spacing.lg,
          gap: theme.spacing.md,
        },
      ]}
    >
      {refreshFailed ? (
        <Notice message="Couldn't refresh this post." onRetry={onRetryRefresh} retrying={retryingRefresh} />
      ) : null}
      <View style={styles.meta}>
        <View
          style={{
            backgroundColor: theme.colors.primary,
            borderRadius: theme.radius.pill,
            paddingHorizontal: theme.spacing.sm + 4,
            paddingVertical: 4,
          }}
        >
          <Text style={{ color: theme.colors.onPrimary, fontSize: theme.fontSize.sm, fontWeight: '700' }}>
            {categoryLabel(publication.category)}
          </Text>
        </View>
        <Text style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm }}>
          {formatPublishedDate(publication.publishedAt)}
        </Text>
      </View>
      <Text
        accessibilityRole="header"
        selectable
        style={{ color: theme.colors.text, fontSize: 26, fontWeight: '800', lineHeight: 32 }}
      >
        {publication.title}
      </Text>
      {organization.data ? (
        <OrganizationRow organization={organization.data} onFollowResult={followBanner.onResult} />
      ) : null}
      {followBanner.message ? <Notice message={followBanner.message} onDismiss={followBanner.dismiss} /> : null}
      <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: theme.colors.border }} />
      <Text selectable style={{ color: theme.colors.text, fontSize: theme.fontSize.md, lineHeight: 24 }}>
        {publication.body}
      </Text>
    </View>
  );
}

type OrganizationRowProps = {
  organization: Organization;
  onFollowResult: ReturnType<typeof useFollowBanner>['onResult'];
};

function OrganizationRow({ organization, onFollowResult }: OrganizationRowProps) {
  const theme = useTheme();
  const openOrganization = () =>
    router.push({ pathname: '/organizations/[id]', params: { id: organization.id } });

  return (
    <View style={[styles.orgRow, { gap: theme.spacing.sm }]}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${organization.name}, ${kindLabel(organization.kind)}`}
        accessibilityHint="Opens the organization"
        onPress={openOrganization}
        style={({ pressed }) => [styles.orgLink, { gap: theme.spacing.sm, opacity: pressed ? 0.7 : 1 }]}
      >
        <OrganizationAvatar organization={organization} size={48} />
        <View style={styles.orgText}>
          <Text numberOfLines={1} style={{ color: theme.colors.text, fontSize: theme.fontSize.md, fontWeight: '700' }}>
            {organization.name}
          </Text>
          <Text style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm }}>
            {kindLabel(organization.kind)}
          </Text>
        </View>
      </Pressable>
      <FollowButton organization={organization} onResult={onFollowResult} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flexGrow: 1 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  sheetArea: { flexGrow: 1 },
  sheet: { flexGrow: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  orgRow: { flexDirection: 'row', alignItems: 'center' },
  orgLink: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  orgText: { flex: 1, gap: 2 },
});
