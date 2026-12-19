/** Types for the EXPO_PUBLIC_* variables documented in .env.example. */
declare namespace NodeJS {
  interface ProcessEnv {
    /** API host without /api/v1, e.g. http://192.168.1.20:5080 */
    EXPO_PUBLIC_API_BASE_URL?: string;
    /** "true" to read from src/mocks instead of the API */
    EXPO_PUBLIC_USE_MOCKS?: string;
  }
}
