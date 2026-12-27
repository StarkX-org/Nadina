import { httpNadinaApi } from '../nadinaApi';
import { apiClient } from '../client';

jest.mock('../client', () => ({
  apiClient: { get: jest.fn(), put: jest.fn(), delete: jest.fn(), post: jest.fn() },
}));

const get = apiClient.get as jest.Mock;

describe('httpNadinaApi.getPost', () => {
  beforeEach(() => get.mockReset());

  it('calls GET /posts/{id} and passes the abort signal', async () => {
    const post = { id: 'abc' };
    get.mockResolvedValue(post);
    const signal = new AbortController().signal;

    await expect(httpNadinaApi.getPost('abc', signal)).resolves.toBe(post);

    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith('/posts/abc', { signal });
  });

  it('encodes the id', async () => {
    get.mockResolvedValue({});
    await httpNadinaApi.getPost('a/b c');
    expect(get).toHaveBeenCalledWith('/posts/a%2Fb%20c', { signal: undefined });
  });
});
