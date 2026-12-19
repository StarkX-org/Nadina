import { ApiError, NetworkError, type HttpMethod } from '@/api/errors';
import { MAX_RETRIES, shouldRetry } from '../queryClient';

const network = (method: HttpMethod) => new NetworkError({ method, path: '/x' });
const http = (status: number, method: HttpMethod = 'GET') =>
  new ApiError({ type: 'about:blank', title: 'Error', status }, { method, path: '/x' });

describe('shouldRetry', () => {
  it.each<HttpMethod>(['GET', 'PUT', 'DELETE'])('retries network failures for %s', (method) => {
    expect(shouldRetry(0, network(method))).toBe(true);
  });

  it.each<HttpMethod>(['POST', 'PATCH'])('never retries network failures for %s', (method) => {
    expect(shouldRetry(0, network(method))).toBe(false);
  });

  it.each([400, 401, 403, 404, 409, 429])('never retries HTTP %i', (status) => {
    expect(shouldRetry(0, http(status))).toBe(false);
  });

  it('does not retry server errors automatically', () => {
    expect(shouldRetry(0, http(500))).toBe(false);
  });

  it('does not retry unknown errors', () => {
    expect(shouldRetry(0, new Error('boom'))).toBe(false);
  });

  it(`stops after ${MAX_RETRIES} retries`, () => {
    expect(shouldRetry(MAX_RETRIES - 1, network('GET'))).toBe(true);
    expect(shouldRetry(MAX_RETRIES, network('GET'))).toBe(false);
  });
});
