import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import FeedScreen from '../../../../app/(tabs)/feed';
import { deferred, makeOrganization, makePublication, page, renderWithClient } from '@/test/render';
import { feedKeys } from '../queries';

jest.mock('expo-router/js-tabs', () => ({ Tabs: { Screen: () => null } }));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const mockApi = { getFeed: jest.fn(), getOrganization: jest.fn() };
jest.mock('@/lib/dataSource', () => ({
  get nadinaApi() {
    return mockApi;
  },
}));

const post = (id: string, title: string, organizationId = 'org-1') => makePublication({ id, title, organizationId });
const lastFeedParams = () => mockApi.getFeed.mock.calls.at(-1)?.[0];
/** The list's RefreshControl props (the mocked ScrollView keeps it as a prop). */
const refreshControl = () => screen.getByTestId('feed-list').props.refreshControl.props;
const pull = async () => {
  await act(async () => {
    await refreshControl().onRefresh();
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  // Also drop queued once-responses left by a previous test.
  mockApi.getFeed.mockReset();
  mockApi.getOrganization.mockReset();
  mockApi.getOrganization.mockResolvedValue(makeOrganization());
});

describe('Feed: load more', () => {
  it('keeps the posts when "Load more" fails, and Retry loads the next page', async () => {
    mockApi.getFeed
      .mockResolvedValueOnce(page([post('a', 'First post'), post('b', 'Second post')], 'cursor-2'))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(page([post('b', 'Second post'), post('c', 'Third post')]));
    await renderWithClient(<FeedScreen />);
    expect(await screen.findByText('First post')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Load more updates' }));

    expect(await screen.findByText("Couldn't load more updates.")).toBeTruthy();
    expect(screen.getByText('First post')).toBeTruthy();
    expect(screen.getByText('Second post')).toBeTruthy();
    expect(screen.queryByText("Couldn't load your feed")).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('Third post')).toBeTruthy();
    expect(lastFeedParams()).toEqual({ cursor: 'cursor-2' });
    // "b" came back on page 2 as well; it is shown once.
    expect(screen.getAllByText('Second post')).toHaveLength(1);
  });
});

describe('Feed: pull to refresh', () => {
  it('shows a new post after a pull, with the spinner only during the pull', async () => {
    mockApi.getFeed.mockResolvedValueOnce(page([post('a', 'Old post')]));
    await renderWithClient(<FeedScreen />);
    expect(await screen.findByText('Old post')).toBeTruthy();
    expect(refreshControl().refreshing).toBe(false);

    const request = deferred<ReturnType<typeof page>>();
    mockApi.getFeed.mockReturnValueOnce(request.promise);
    let pulled!: Promise<void>;
    await act(async () => {
      pulled = refreshControl().onRefresh();
    });
    expect(refreshControl().refreshing).toBe(true);

    await act(async () => {
      request.resolve(page([post('n', 'New post'), post('a', 'Old post')]));
      await pulled;
    });

    expect(await screen.findByText('New post')).toBeTruthy();
    expect(screen.getByText('Old post')).toBeTruthy();
    expect(refreshControl().refreshing).toBe(false);
  });

  it('keeps the old posts and shows a notice when the refresh fails', async () => {
    mockApi.getFeed.mockResolvedValueOnce(page([post('a', 'Old post')])).mockRejectedValueOnce(new Error('offline'));
    await renderWithClient(<FeedScreen />);
    expect(await screen.findByText('Old post')).toBeTruthy();

    await pull();

    expect(await screen.findByText("Couldn't refresh your feed.")).toBeTruthy();
    expect(screen.getByText('Old post')).toBeTruthy();
    expect(screen.queryByText("Couldn't load your feed")).toBeNull();
    expect(refreshControl().refreshing).toBe(false);
  });

  it('does not show the spinner for a background refresh', async () => {
    mockApi.getFeed.mockResolvedValueOnce(page([post('a', 'Old post')])).mockReturnValueOnce(new Promise(() => {}));
    const { client } = await renderWithClient(<FeedScreen />);
    expect(await screen.findByText('Old post')).toBeTruthy();

    await act(async () => {
      void client.invalidateQueries({ queryKey: feedKeys.all });
    });

    await waitFor(() => expect(mockApi.getFeed).toHaveBeenCalledTimes(2));
    expect(refreshControl().refreshing).toBe(false);
  });
});

describe('Feed: empty and error states', () => {
  it('the empty state opens Discover', async () => {
    mockApi.getFeed.mockResolvedValue(page([]));
    await renderWithClient(<FeedScreen />);

    expect(await screen.findByText('Your feed is quiet')).toBeTruthy();
    expect(screen.getByText('Follow a few organizations to see their posts.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Discover organizations' }));

    expect(router.navigate).toHaveBeenCalledWith('/discover');
  });

  it('the full error state retries', async () => {
    mockApi.getFeed.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(page([post('a', 'Back again')]));
    await renderWithClient(<FeedScreen />);

    expect(await screen.findByText("Couldn't load your feed")).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Back again')).toBeTruthy();
    expect(mockApi.getFeed).toHaveBeenCalledTimes(2);
  });
});

describe('Feed: cards', () => {
  it('still shows the post when the organization name request fails', async () => {
    mockApi.getFeed.mockResolvedValue(page([post('a', 'Known org post', 'org-1'), post('b', 'Unknown org post', 'org-2')]));
    mockApi.getOrganization.mockImplementation((id: string) =>
      id === 'org-1' ? Promise.resolve(makeOrganization()) : Promise.reject(new Error('offline')),
    );
    await renderWithClient(<FeedScreen />);

    expect(await screen.findByText('Unknown org post')).toBeTruthy();
    await waitFor(() => expect(mockApi.getOrganization).toHaveBeenCalledWith('org-2', expect.anything()));
    expect(await screen.findByText('StarkX')).toBeTruthy();
    expect(screen.getAllByText('StarkX')).toHaveLength(1);
    // The card without a name is still a working button, just without "from …".
    const card = screen.getByRole('button', { name: /Unknown org post/ });
    expect(card.props.accessibilityLabel).not.toMatch(/from/);
    expect(screen.queryByText("Couldn't load your feed")).toBeNull();
  });

  it('tapping a card opens the publication', async () => {
    mockApi.getFeed.mockResolvedValue(page([post('pub-9', 'Tap me')]));
    await renderWithClient(<FeedScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: /Tap me/ }));

    expect(router.push).toHaveBeenCalledWith({ pathname: '/posts/[id]', params: { id: 'pub-9' } });
  });
});
