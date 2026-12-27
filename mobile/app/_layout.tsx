import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { useAppStateFocus } from '@/hooks/useAppStateFocus';
import { createQueryClient } from '@/lib/queryClient';

export default function RootLayout() {
  const [queryClient] = useState(createQueryClient);
  useAppStateFocus();

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="auto" />
      <Stack>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
        <Stack.Screen name="organizations/[id]" options={{ title: 'Organization' }} />
        <Stack.Screen name="posts/[id]" options={{ title: 'Post', headerShown: false }} />
      </Stack>
    </QueryClientProvider>
  );
}
