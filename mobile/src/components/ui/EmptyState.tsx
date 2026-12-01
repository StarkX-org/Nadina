import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from './theme';

export type EmptyStateProps = {
  title: string;
  message?: string;
  /** Optional call to action, e.g. a button that opens Discover. */
  action?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function EmptyState({ title, message, action, style }: EmptyStateProps) {
  const theme = useTheme();
  return (
    <View style={[styles.container, { padding: theme.spacing.lg, gap: theme.spacing.sm }, style]}>
      <Text
        accessibilityRole="header"
        style={[styles.center, { color: theme.colors.text, fontSize: theme.fontSize.lg, fontWeight: '600' }]}
      >
        {title}
      </Text>
      {message ? (
        <Text style={[styles.center, { color: theme.colors.textMuted, fontSize: theme.fontSize.md }]}>
          {message}
        </Text>
      ) : null}
      {action ? <View style={{ marginTop: theme.spacing.sm }}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
});
