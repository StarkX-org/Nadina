import { Stack, useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { ErrorState, LoadingState, Screen, useTheme } from '@/components/ui';
import { usePost } from '@/features/feed/queries';

/** Minimal publication screen so the Feed can link here. Replaced by the full design in the next step. */
export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const post = usePost(id);

  if (post.isPending) return <LoadingState />;
  if (post.isError) {
    return <ErrorState error={post.error} onRetry={() => post.refetch()} retrying={post.isRefetching} />;
  }

  return (
    <Screen title={post.data.title}>
      <Stack.Screen options={{ title: 'Post' }} />
      <Text style={{ color: theme.colors.text, fontSize: theme.fontSize.md, lineHeight: 23 }}>{post.data.body}</Text>
    </Screen>
  );
}
