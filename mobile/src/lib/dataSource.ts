import { httpNadinaApi, type NadinaApi } from '@/api/nadinaApi';
import { mockNadinaApi } from '@/mocks/mockApi';
import { env } from './env';

/**
 * The single switch between mock data and the real API.
 * Features import `nadinaApi` from here and never reference mocks directly.
 */
export const nadinaApi: NadinaApi = env.useMocks ? mockNadinaApi : httpNadinaApi;
