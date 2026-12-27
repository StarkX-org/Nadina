import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, useTheme } from '@/components/ui';

type NoticeProps = {
  message: string;
  /** Shows a retry action when given. */
  onRetry?: () => void;
  retryLabel?: string;
  /** Disables the retry action while it runs. */
  retrying?: boolean;
  /** Shows a close button when given. */
  onDismiss?: () => void;
  style?: StyleProp<ViewStyle>;
};

/** Small navy banner for errors that do not replace the content, with an optional retry. */
export function Notice({ message, onRetry, retryLabel = 'Retry', retrying = false, onDismiss, style }: NoticeProps) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.banner,
        {
          backgroundColor: theme.colors.navy,
          borderRadius: theme.radius.md,
          paddingLeft: theme.spacing.md,
          paddingRight: onRetry || onDismiss ? theme.spacing.xs : theme.spacing.md,
          gap: theme.spacing.sm,
        },
        style,
      ]}
    >
      <Icon name="alert-circle" size={20} color={theme.colors.onPrimary} />
      <Text style={[styles.message, { color: theme.colors.onPrimary, fontSize: theme.fontSize.sm }]}>{message}</Text>
      {onRetry ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={retryLabel}
          accessibilityState={{ disabled: retrying }}
          disabled={retrying}
          onPress={onRetry}
          style={({ pressed }) => [
            styles.action,
            { paddingHorizontal: theme.spacing.sm + 4, opacity: retrying ? 0.5 : pressed ? 0.7 : 1 },
          ]}
        >
          <Text style={{ color: theme.colors.onPrimary, fontSize: theme.fontSize.sm, fontWeight: '700' }}>
            {retryLabel}
          </Text>
        </Pressable>
      ) : null}
      {onDismiss ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          onPress={onDismiss}
          style={({ pressed }) => [styles.action, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Icon name="x" size={18} color={theme.colors.onPrimary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  message: { flex: 1, fontWeight: '600', paddingVertical: 10 },
  action: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
});
