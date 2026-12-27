import { isApiError } from '@/api/errors';
import type { Publication } from '@/api/types';
import { mockNadinaApi } from '../mockApi';

const hiddenPost: Publication = {
  id: 'hidden-post',
  organizationId: '8a2ed584-eae6-4b7e-81ca-d43ca365c764',
  category: 'post',
  title: 'Hidden',
  body: 'Hidden by a moderator.',
  externalUrl: null,
  visibility: 'hidden',
  publishedAt: '2026-11-01T00:00:00Z',
};

jest.mock('../fixtures', () => {
  const actual = jest.requireActual('../fixtures');
  return { ...actual, mockPublications: [...actual.mockPublications, hiddenPost] };
});

describe('mockNadinaApi.getPost', () => {
  it('returns a visible post', async () => {
    await expect(mockNadinaApi.getPost('071272aa-9600-49d1-b4d3-f108909ff110')).resolves.toMatchObject({
      title: 'Intro to C#',
    });
  });

  it.each([
    ['an unknown id', 'does-not-exist'],
    ['a hidden post', 'hidden-post'],
  ])('rejects %s with a 404', async (_name, id) => {
    const error = await mockNadinaApi.getPost(id).catch((e: unknown) => e);
    expect(isApiError(error) && error.status).toBe(404);
  });
});

describe('mock feed fixtures', () => {
  it('has more than one page for the followed organization', async () => {
    const first = await mockNadinaApi.getFeed();
    expect(first.items).toHaveLength(20);
    expect(first.nextCursor).not.toBeNull();
  });
});
