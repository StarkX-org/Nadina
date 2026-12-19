import { router } from 'expo-router';
import { Text } from 'react-native';
import { Button, Screen, useTheme } from '@/components/ui';

/** Placeholder: student profile form (displayName, university) goes here. */
export default function ProfileSetupScreen() {
  const theme = useTheme();
  return (
    <Screen title="Profile setup">
      <Text style={{ color: theme.colors.textMuted }}>
        Placeholder. The display name and university form will be built here.
      </Text>
      <Button label="Continue to Discover" onPress={() => router.replace('/discover')} />
    </Screen>
  );
}
