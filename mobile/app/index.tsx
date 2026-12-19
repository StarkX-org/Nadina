import { Redirect } from 'expo-router';

/**
 * Entry route. Sign-in and the onboarding gate (GET /me → studentProfile null
 * → profile setup) are not built yet, so this goes straight to the tabs.
 */
export default function Index() {
  return <Redirect href="/feed" />;
}
