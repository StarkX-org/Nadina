import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Organization } from '@/api/types';
import { useTheme } from '@/components/ui';

type OrganizationAvatarProps = {
  organization: Pick<Organization, 'id' | 'name'>;
  size?: number;
  style?: StyleProp<ViewStyle>;
};

/** Stable, non-negative hash so an organization always gets the same colour. */
function hashId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(hash);
}

export function avatarColorFor(id: string, palette: readonly string[]): string {
  return palette[hashId(id) % palette.length] ?? palette[0] ?? '#13274C';
}

/** Circle with the organization's first letter. Decorative: the name is shown next to it. */
export function OrganizationAvatar({ organization, size = 56, style }: OrganizationAvatarProps) {
  const theme = useTheme();
  const letter = organization.name.trim().charAt(0).toUpperCase() || '?';
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: avatarColorFor(organization.id, theme.avatarColors),
        },
        style,
      ]}
    >
      <Text style={{ color: theme.colors.onPrimary, fontSize: size * 0.42, fontWeight: '700' }}>{letter}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
});
