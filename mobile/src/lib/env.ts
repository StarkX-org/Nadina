/**
 * Runtime configuration read from EXPO_PUBLIC_* variables.
 *
 * Expo inlines these at bundle time, so they must be accessed with static
 * `process.env.EXPO_PUBLIC_*` expressions (no destructuring or dynamic keys).
 * Never put secrets in EXPO_PUBLIC_* variables: they ship inside the app bundle.
 */

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

export const env = {
  apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL?.trim() || undefined,
  useMocks: process.env.EXPO_PUBLIC_USE_MOCKS === 'true',
} as const;

/** Returns the API host (no trailing slash). Throws if it was not configured. */
export function getApiBaseUrl(): string {
  if (!env.apiBaseUrl) {
    throw new ConfigError(
      'EXPO_PUBLIC_API_BASE_URL is not set. Copy .env.example to .env, or set EXPO_PUBLIC_USE_MOCKS=true.',
    );
  }
  return env.apiBaseUrl.replace(/\/+$/, '');
}
