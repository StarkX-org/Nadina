import { fireEvent, screen } from '@testing-library/react-native';
import DiscoverScreen from '../../../../app/(tabs)/discover';
import OrganizationScreen from '../../../../app/organizations/[id]';
import { deferred, makeOrganization, makePublication, page, renderWithClient } from '@/test/render';

jest.mock('expo-router/js-tabs', () => ({ Tabs: { Screen: () => null } }));
jest.mock('expo-router', () => ({
  Link: ({ children }: { children: unknown }) => children,
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ id: 'org-1' }),
  router: { canGoBack: () => true, back: jest.fn(), replace: jest.fn() },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const mockApi = {
  listOrganizations: jest.fn(),
  getOrganization: jest.fn(),
  listOrganizationPosts: jest.fn(),
  followOrganization: jest.fn(),
  unfollowOrganization: jest.fn(),
  getFeed: jest.fn(),
};
jest.mock('@/lib/dataSource', () => ({
  get nadinaApi() {
    return mockApi;
  },
}));

const org = makeOrganization();

beforeEach(() => {
  jest.clearAllMocks();
  mockApi.listOrganizations.mockResolvedValue(page([org]));
  mockApi.getOrganization.mockResolvedValue(org);
  mockApi.listOrganizationPosts.mockResolvedValue(page([makePublication()]));
});

describe('Follow button', () => {
  it('shows "Following" only after the call resolves, and sends one request on a double tap', async () => {
    const request = deferred();
    mockApi.followOrganization.mockReturnValueOnce(request.promise);
    await renderWithClient(<DiscoverScreen />);

    const button = await screen.findByRole('button', { name: 'Follow StarkX' });
    await fireEvent.press(button);
    await fireEvent.press(button);

    expect(mockApi.followOrganization).toHaveBeenCalledTimes(1);
    expect(mockApi.followOrganization).toHaveBeenCalledWith('org-1');
    expect(screen.queryByText('Following')).toBeNull();
    expect(screen.getByRole('button', { name: 'Follow StarkX' })).toBeDisabled();

    // The server now reports the follow, as a real refetch would.
    mockApi.listOrganizations.mockResolvedValue(page([{ ...org, isFollowed: true }]));
    request.resolve();

    expect(await screen.findByText('Following')).toBeTruthy();
    expect(screen.queryByText("Couldn't follow. Try again.")).toBeNull();
  });

  it('keeps "Follow" and shows the banner when the call fails', async () => {
    mockApi.followOrganization.mockRejectedValueOnce(new Error('offline'));
    await renderWithClient(<DiscoverScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Follow StarkX' }));

    expect(await screen.findByText("Couldn't follow. Try again.")).toBeTruthy();
    expect(screen.getByText('Follow')).toBeTruthy();
    expect(screen.queryByText('Following')).toBeNull();
  });

  it('shows the unfollow banner when unfollowing fails', async () => {
    mockApi.listOrganizations.mockResolvedValue(page([{ ...org, isFollowed: true }]));
    mockApi.unfollowOrganization.mockRejectedValueOnce(new Error('offline'));
    await renderWithClient(<DiscoverScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Following StarkX. Unfollow' }));

    expect(await screen.findByText("Couldn't unfollow. Try again.")).toBeTruthy();
    expect(screen.getByText('Following')).toBeTruthy();
  });

  it('following on Details updates the Discover card', async () => {
    // Discover's background refresh never finishes, so the card can only change through the cache update.
    mockApi.listOrganizations.mockResolvedValueOnce(page([org])).mockReturnValue(new Promise(() => {}));
    mockApi.getOrganization.mockResolvedValueOnce(org).mockReturnValue(new Promise(() => {}));
    mockApi.followOrganization.mockResolvedValueOnce(undefined);

    await renderWithClient(
      <>
        <DiscoverScreen />
        <OrganizationScreen />
      </>,
    );
    await screen.findByText('Open day');
    const followButtons = screen.getAllByRole('button', { name: 'Follow StarkX' });
    expect(followButtons).toHaveLength(2); // Discover card and Details header

    await fireEvent.press(followButtons[1]!);

    expect(await screen.findAllByRole('button', { name: 'Following StarkX. Unfollow' })).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Follow StarkX' })).toBeNull();
  });
});
