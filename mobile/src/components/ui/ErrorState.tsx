import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { isApiError, isNetworkError } from '@/api/errors';
import { Button } from './Button';
import { useTheme } from './theme';

export type ErrorStateProps = {
  /** The thrown error; used to pick a friendly default message. */
  error?: unknown;
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  /** Disable the retry button while a refetch is in flight. */
  retrying?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Maps an error to a user-facing message without exposing server internals. */
export function describeError(error: unknown): string {
  if (isNetworkError(error)) return 'Check your connection and try again.';
  if (isApiError(error)) {
    if (error.status === 404) return 'This item is no longer available.';
    if (error.status === 403) return "You don't have access to this.";
    if (error.status === 429) return 'Too many requests. Please wait a moment and try again.';
    if (error.isServerError) return 'The server had a problem. Please try again.';
  }
  return 'Something went wrong. Please try again.';
}

export function ErrorState({
  error,
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Try again',
  retrying = false,
  style,
}: ErrorStateProps) {
  const theme = useTheme();
  return (
    <View
      style={[styles.container, { padding: theme.spacing.lg, gap: theme.spacing.sm }, style]}
      accessibilityRole="alert"
    >
      <Text
        style={[styles.center, { color: theme.colors.danger, fontSize: theme.fontSize.lg, fontWeight: '600' }]}
      >
        {title}
      </Text>
      <Text style={[styles.center, { color: theme.colors.textMuted, fontSize: theme.fontSize.md }]}>
        {message ?? describeError(error)}
      </Text>
      {onRetry ? (
        <Button label={retryLabel} onPress={onRetry} disabled={retrying} style={{ marginTop: theme.spacing.sm }} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
});
