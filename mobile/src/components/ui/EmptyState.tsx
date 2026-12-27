import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { IconName } from './Icon';
import { StateCard } from './StateCard';
import { useTheme } from './theme';

export type EmptyStateProps = {
  title: string;
  message?: string;
  /** Optional call to action, e.g. a button that opens Discover. */
  action?: ReactNode;
  /** Feather icon in the round badge. Default `search`. */
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
};

export function EmptyState({ title, message, action, icon = 'search', style }: EmptyStateProps) {
  const theme = useTheme();
  return (
    <StateCard icon={icon} iconStyle="gradient" style={style}>
      <Text
        accessibilityRole="header"
        style={[styles.center, { color: theme.colors.text, fontSize: theme.fontSize.xl, fontWeight: '700' }]}
      >
        {title}
      </Text>
      {message ? (
        <Text style={[styles.center, { color: theme.colors.textMuted, fontSize: theme.fontSize.md }]}>
          {message}
        </Text>
      ) : null}
      {action ? <View style={{ marginTop: theme.spacing.md }}>{action}</View> : null}
    </StateCard>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
});
