import { setAccessTokenProvider, getAccessToken } from '../auth';
import { createApiClient } from '../client';
import { ApiError, NetworkError, parseRetryAfter } from '../errors';

type FetchArgs = [input: RequestInfo | URL, init?: RequestInit];

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
}

function setup(response: Response | Error, token: string | null = null) {
  const fetchFn = jest.fn<Promise<Response>, FetchArgs>(() =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response),
  );
  const client = createApiClient({
    baseUrl: 'https://api.test.invalid/',
    fetchFn,
    getAccessToken: async () => token,
  });
  const lastCall = () => {
    const [url, init] = fetchFn.mock.calls[0]!;
    return { url: String(url), init: init!, headers: init!.headers as Record<string, string> };
  };
  return { client, fetchFn, lastCall };
}

describe('createApiClient', () => {
  it('prefixes /api/v1, encodes query params and skips empty ones', async () => {
    const { client, lastCall } = setup(jsonResponse({ items: [], nextCursor: null }));

    const page = await client.get('/organizations', {
      query: { q: 'robot lab', kind: 'team', cursor: undefined, limit: 20 },
    });

    expect(page).toEqual({ items: [], nextCursor: null });
    expect(lastCall().url).toBe('https://api.test.invalid/api/v1/organizations?q=robot%20lab&kind=team&limit=20');
    expect(lastCall().init.method).toBe('GET');
    expect(lastCall().init.body).toBeUndefined();
  });

  it('sends JSON bodies with a Content-Type header', async () => {
    const profile = { displayName: 'Sam Lee', university: 'Example University' };
    const { client, lastCall } = setup(jsonResponse(profile));

    await expect(client.put('/me/student-profile', profile)).resolves.toEqual(profile);
    expect(lastCall().init.method).toBe('PUT');
    expect(lastCall().init.body).toBe(JSON.stringify(profile));
    expect(lastCall().headers['Content-Type']).toBe('application/json');
  });

  it('returns undefined for 204 No Content', async () => {
    const { client } = setup(new Response(null, { status: 204 }));
    await expect(client.put('/me/follows/abc')).resolves.toBeUndefined();
  });

  it('adds the bearer token only when the provider returns one', async () => {
    const withToken = setup(jsonResponse({}), 'test-token');
    await withToken.client.get('/me');
    expect(withToken.lastCall().headers.Authorization).toBe('Bearer test-token');

    const withoutToken = setup(jsonResponse({}), null);
    await withoutToken.client.get('/me');
    expect(withoutToken.lastCall().headers.Authorization).toBeUndefined();
  });

  it('parses Problem Details into ApiError with field errors and traceId', async () => {
    const problem = {
      type: 'about:blank',
      title: 'One or more validation errors occurred.',
      status: 400,
      traceId: '01JERR5MQ7K1WVCQMADE0B5DKZ',
      errors: { title: ['Title is required.'] },
    };
    const { client } = setup(
      jsonResponse(problem, { status: 400, headers: { 'Content-Type': 'application/problem+json' } }),
    );

    const error = await client.post('/organizations/x/posts', {}).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.title).toBe(problem.title);
    expect(apiError.traceId).toBe(problem.traceId);
    expect(apiError.fieldErrors).toEqual({ title: ['Title is required.'] });
    expect(apiError.method).toBe('POST');
    expect(apiError.isClientError).toBe(true);
  });

  it('uses the HTTP status over the body and tolerates non-JSON error bodies', async () => {
    const { client } = setup(new Response('<html>Bad gateway</html>', { status: 502, statusText: 'Bad Gateway' }));

    const error = (await client.get('/me/feed').catch((e: unknown) => e)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(502);
    expect(error.title).toBe('Bad Gateway');
    expect(error.fieldErrors).toEqual({});
    expect(error.isServerError).toBe(true);
  });

  it('reads Retry-After on 429', async () => {
    const { client } = setup(
      jsonResponse(
        { type: 'about:blank', title: 'Too Many Requests', status: 429, traceId: 't' },
        { status: 429, headers: { 'Retry-After': '30' } },
      ),
    );
    const error = (await client.get('/me').catch((e: unknown) => e)) as ApiError;
    expect(error.retryAfterSeconds).toBe(30);
  });

  it('wraps fetch failures in NetworkError with the request method', async () => {
    const { client } = setup(new TypeError('Network request failed'));
    const error = await client.delete('/me/follows/abc').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NetworkError);
    expect((error as NetworkError).method).toBe('DELETE');
  });

  it('rethrows aborts untouched', async () => {
    const abort = new Error('Aborted');
    abort.name = 'AbortError';
    const { client } = setup(abort);
    await expect(client.get('/me')).rejects.toBe(abort);
  });
});

describe('parseRetryAfter', () => {
  it('handles seconds, HTTP dates and garbage', () => {
    const now = Date.parse('2026-12-01T12:00:00Z');
    expect(parseRetryAfter('120', now)).toBe(120);
    expect(parseRetryAfter('Tue, 01 Dec 2026 12:00:10 GMT', now)).toBe(10);
    expect(parseRetryAfter('soon', now)).toBeUndefined();
    expect(parseRetryAfter(null, now)).toBeUndefined();
  });
});

describe('access token provider', () => {
  afterEach(() => setAccessTokenProvider(null));

  it('returns null until a provider is registered', async () => {
    await expect(getAccessToken()).resolves.toBeNull();
    setAccessTokenProvider(async () => 'abc');
    await expect(getAccessToken()).resolves.toBe('abc');
  });
});
