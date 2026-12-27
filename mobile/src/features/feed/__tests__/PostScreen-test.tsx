import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import PostScreen from '../../../../app/posts/[id]';
import { makeOrganization, makePublication, notFoundError, renderWithClient } from '@/test/render';
import { postKeys } from '../queries';

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: 'pub-1' }),
  router: { canGoBack: jest.fn(() => true), back: jest.fn(), replace: jest.fn(), push: jest.fn() },
}));
jest.mock('expo-linking', () => ({ openURL: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const mockApi = {
  getPost: jest.fn(),
  getOrganization: jest.fn(),
  followOrganization: jest.fn(),
  unfollowOrganization: jest.fn(),
};
jest.mock('@/lib/dataSource', () => ({
  get nadinaApi() {
    return mockApi;
  },
}));

const openURL = Linking.openURL as jest.Mock;
const LONG_BODY = 'First paragraph of the post.\n\nSecond paragraph, which must not be cut off in the detail view.';

beforeEach(() => {
  jest.clearAllMocks();
  mockApi.getOrganization.mockResolvedValue(makeOrganization());
});

describe('Publication detail', () => {
  it('shows the title, full body and organization, and "Open link" opens the right address', async () => {
    mockApi.getPost.mockResolvedValue(
      makePublication({ title: 'Flutter bootcamp', body: LONG_BODY, externalUrl: 'https://example.org/register' }),
    );
    openURL.mockResolvedValue(true);
    await renderWithClient(<PostScreen />);

    expect(await screen.findByText('Flutter bootcamp')).toBeTruthy();
    expect(mockApi.getPost).toHaveBeenCalledWith('pub-1', expect.anything());
    const body = screen.getByText(LONG_BODY);
    expect(body.props.numberOfLines).toBeUndefined();
    expect(body.props.selectable).toBe(true);
    expect(await screen.findByText('StarkX')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Follow StarkX' })).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Open link: https://example.org/register' }));

    expect(openURL).toHaveBeenCalledTimes(1);
    expect(openURL).toHaveBeenCalledWith('https://example.org/register');
    expect(screen.queryByText("Couldn't open the link.")).toBeNull();
  });

  it('shows "Couldn\'t open the link." when the link cannot be opened', async () => {
    mockApi.getPost.mockResolvedValue(makePublication({ externalUrl: 'https://example.org/x' }));
    openURL.mockRejectedValueOnce(new Error('No app can open this'));
    await renderWithClient(<PostScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: /^Open link/ }));

    expect(await screen.findByText("Couldn't open the link.")).toBeTruthy();
  });

  it.each([
    ['no link', null],
    ['a non-https link', 'http://example.org/insecure'],
  ])('shows no "Open link" button for %s', async (_name, externalUrl) => {
    mockApi.getPost.mockResolvedValue(makePublication({ title: 'No link here', externalUrl }));
    await renderWithClient(<PostScreen />);

    expect(await screen.findByText('No link here')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Open link/ })).toBeNull();
  });

  it('tapping the organization opens it', async () => {
    mockApi.getPost.mockResolvedValue(makePublication());
    await renderWithClient(<PostScreen />);

    await fireEvent.press(await screen.findByRole('link', { name: 'StarkX, Team' }));

    expect(router.push).toHaveBeenCalledWith({ pathname: '/organizations/[id]', params: { id: 'org-1' } });
  });

  it('keeps the post readable without the organization row when the organization fails', async () => {
    mockApi.getPost.mockResolvedValue(makePublication({ title: 'Still readable' }));
    mockApi.getOrganization.mockRejectedValue(new Error('offline'));
    await renderWithClient(<PostScreen />);

    expect(await screen.findByText('Still readable')).toBeTruthy();
    await waitFor(() => expect(mockApi.getOrganization).toHaveBeenCalled());
    expect(screen.queryByText('StarkX')).toBeNull();
    expect(screen.queryByRole('button', { name: /Follow/ })).toBeNull();
  });

  it('shows the follow failure banner', async () => {
    mockApi.getPost.mockResolvedValue(makePublication());
    mockApi.followOrganization.mockRejectedValueOnce(new Error('offline'));
    await renderWithClient(<PostScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Follow StarkX' }));

    expect(await screen.findByText("Couldn't follow. Try again.")).toBeTruthy();
    expect(screen.getByText('Follow')).toBeTruthy();
  });

  it('keeps the post on screen when a background refresh fails', async () => {
    mockApi.getPost.mockResolvedValueOnce(makePublication({ title: 'Kept post' })).mockRejectedValueOnce(new Error('offline'));
    const { client } = await renderWithClient(<PostScreen />);
    expect(await screen.findByText('Kept post')).toBeTruthy();

    await act(async () => {
      await client.refetchQueries({ queryKey: postKeys.detail('pub-1') });
    });

    expect(await screen.findByText("Couldn't refresh this post.")).toBeTruthy();
    expect(screen.getByText('Kept post')).toBeTruthy();
  });

  it('shows "This item is no longer available." with "Go back" for a 404', async () => {
    mockApi.getPost.mockRejectedValue(notFoundError());
    await renderWithClient(<PostScreen />);

    expect(await screen.findByText('This item is no longer available.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Go back' }));

    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('"Go back" opens the Feed when there is no previous screen', async () => {
    (router.canGoBack as jest.Mock).mockReturnValueOnce(false);
    mockApi.getPost.mockRejectedValue(notFoundError());
    await renderWithClient(<PostScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Go back' }));

    expect(router.replace).toHaveBeenCalledWith('/feed');
  });

  it('retries a failed load', async () => {
    mockApi.getPost.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(makePublication({ title: 'Loaded' }));
    await renderWithClient(<PostScreen />);

    expect(await screen.findByText("Couldn't load this post")).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Loaded')).toBeTruthy();
  });
});
