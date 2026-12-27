import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Organization } from '@/api/types';
import { useTheme } from '@/components/ui';
import type { FollowResult } from '../useFollowBanner';
import { FollowButton } from './FollowButton';
import { OrganizationAvatar } from './OrganizationAvatar';

export const kindLabel = (kind: Organization['kind']) => (kind === 'company' ? 'Company' : 'Team');

type OrganizationCardProps = {
  organization: Organization;
  onFollowResult?: (result: FollowResult) => void;
};

/**
 * White card with the organization's letter, name, kind and description.
 * The Follow button is a sibling of the pressable area, not inside it.
 */
export function OrganizationCard({ organization, onFollowResult }: OrganizationCardProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, padding: theme.spacing.md, gap: theme.spacing.sm },
      ]}
    >
      <Link href={{ pathname: '/organizations/[id]', params: { id: organization.id } }} asChild>
        <Pressable
          accessibilityRole="link"
          accessibilityHint="Opens the organization"
          style={({ pressed }) => [styles.main, { gap: theme.spacing.md, opacity: pressed ? 0.7 : 1 }]}
        >
          <OrganizationAvatar organization={organization} />
          <View style={styles.text}>
            <Text numberOfLines={1} style={{ color: theme.colors.text, fontSize: theme.fontSize.lg, fontWeight: '700' }}>
              {organization.name}
            </Text>
            <Text style={{ color: theme.colors.primary, fontSize: theme.fontSize.sm, fontWeight: '600' }}>
              {kindLabel(organization.kind)}
            </Text>
            {organization.description ? (
              <Text
                numberOfLines={2}
                style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm, lineHeight: 19, marginTop: 2 }}
              >
                {organization.description}
              </Text>
            ) : null}
          </View>
        </Pressable>
      </Link>
      <FollowButton organization={organization} onResult={onFollowResult} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center' },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1, gap: 2 },
});
