import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import OrganizationScreen from '../../../../app/organizations/[id]';
import { makeOrganization, makePublication, notFoundError, page, renderWithClient } from '@/test/render';
import { organizationKeys } from '../queries';

jest.mock('expo-router', () => ({
  Link: ({ children }: { children: unknown }) => children,
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ id: 'org-1' }),
  router: { canGoBack: jest.fn(() => true), back: jest.fn(), replace: jest.fn() },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const mockApi = {
  getOrganization: jest.fn(),
  listOrganizationPosts: jest.fn(),
  followOrganization: jest.fn(),
  unfollowOrganization: jest.fn(),
};
jest.mock('@/lib/dataSource', () => ({
  get nadinaApi() {
    return mockApi;
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
});

describe('Organization details', () => {
  it('shows the organization and its posts, with the fallback description', async () => {
    mockApi.getOrganization.mockResolvedValue(makeOrganization({ description: null }));
    mockApi.listOrganizationPosts.mockResolvedValue(page([makePublication()]));
    await renderWithClient(<OrganizationScreen />);

    expect(await screen.findByText('Open day')).toBeTruthy();
    expect(screen.getByText('StarkX')).toBeTruthy();
    expect(screen.getByText('Team')).toBeTruthy();
    expect(screen.getByText('This organization has not added a description yet.')).toBeTruthy();
    expect(screen.queryByText(/loaded/)).toBeNull();
  });

  it('keeps the visible posts when a posts refresh fails', async () => {
    mockApi.getOrganization.mockResolvedValue(makeOrganization());
    mockApi.listOrganizationPosts
      .mockResolvedValueOnce(page([makePublication({ id: 'p1', title: 'First post' })]))
      .mockRejectedValueOnce(new Error('offline'));
    const { client } = await renderWithClient(<OrganizationScreen />);
    expect(await screen.findByText('First post')).toBeTruthy();

    await act(async () => {
      await client.refetchQueries({ queryKey: organizationKeys.posts('org-1') });
    });

    expect(await screen.findByText("Couldn't refresh updates.")).toBeTruthy();
    expect(screen.getByText('First post')).toBeTruthy();
    expect(screen.queryByText("Couldn't load updates")).toBeNull();
  });

  it('keeps the loaded posts when "Load more" fails', async () => {
    mockApi.getOrganization.mockResolvedValue(makeOrganization());
    mockApi.listOrganizationPosts
      .mockResolvedValueOnce(page([makePublication({ id: 'p1', title: 'First post' })], 'next'))
      .mockRejectedValueOnce(new Error('offline'));
    await renderWithClient(<OrganizationScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Load more updates' }));

    expect(await screen.findByText("Couldn't load more updates.")).toBeTruthy();
    expect(screen.getByText('First post')).toBeTruthy();
  });

  it('shows "no longer available" with a way back for a 404', async () => {
    mockApi.getOrganization.mockRejectedValue(notFoundError());
    mockApi.listOrganizationPosts.mockRejectedValue(notFoundError());
    await renderWithClient(<OrganizationScreen />);

    expect(await screen.findByText('This item is no longer available.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Go back' }));
    expect(router.back).toHaveBeenCalledTimes(1);
  });
});
