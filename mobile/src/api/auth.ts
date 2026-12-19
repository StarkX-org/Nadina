/**
 * Placeholder hook for attaching `Authorization: Bearer <token>`.
 *
 * The identity provider has NOT been chosen yet (see docs/API_CONTRACT.md and
 * TECH_STACK.md). When it is, the auth feature registers a provider here that
 * returns the current access token (e.g. read from expo-secure-store and
 * refreshed as needed). Until then no provider is set and no header is sent.
 */

export type AccessTokenProvider = () => string | null | Promise<string | null>;

let accessTokenProvider: AccessTokenProvider | null = null;

/** Registers (or clears, with null) the function that supplies the access token. */
export function setAccessTokenProvider(provider: AccessTokenProvider | null): void {
  accessTokenProvider = provider;
}

/** Returns the current access token, or null when signed out / no provider is registered. */
export async function getAccessToken(): Promise<string | null> {
  if (!accessTokenProvider) return null;
  return (await accessTokenProvider()) ?? null;
}
