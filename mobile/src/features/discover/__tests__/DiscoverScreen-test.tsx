import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import DiscoverScreen from '../../../../app/(tabs)/discover';
import { makeOrganization, page, renderWithClient } from '@/test/render';
import { buildOrganizationFilters } from '../filters';

jest.mock('expo-router/js-tabs', () => ({ Tabs: { Screen: () => null } }));
jest.mock('expo-router', () => ({ Link: ({ children }: { children: unknown }) => children }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const mockApi = { listOrganizations: jest.fn() };
jest.mock('@/lib/dataSource', () => ({
  get nadinaApi() {
    return mockApi;
  },
}));

const SEARCH = 'Search companies and teams';
const lastListParams = () => mockApi.listOrganizations.mock.calls.at(-1)?.[0];

beforeEach(() => {
  jest.clearAllMocks();
});

describe('Discover: load more', () => {
  it('keeps the loaded items when "Load more" fails, and retry loads the next page', async () => {
    mockApi.listOrganizations
      .mockResolvedValueOnce(page([makeOrganization({ id: 'a', name: 'Alpha' }), makeOrganization({ id: 'b', name: 'Beta' })], 'cursor-2'))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(page([makeOrganization({ id: 'c', name: 'Gamma' })]));

    await renderWithClient(<DiscoverScreen />);
    expect(await screen.findByText('Alpha')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Load more organizations' }));

    expect(await screen.findByText("Couldn't load more organizations.")).toBeTruthy();
    expect(screen.getByText('Alpha')).toBeTruthy();
    expect(screen.getByText('Beta')).toBeTruthy();
    expect(screen.queryByText("Couldn't load organizations")).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('Gamma')).toBeTruthy();
    expect(screen.getByText('Alpha')).toBeTruthy();
    expect(lastListParams()).toEqual({ cursor: 'cursor-2' });
    expect(screen.queryByText("Couldn't load more organizations.")).toBeNull();
  });
});

describe('Discover: search and kind', () => {
  it('sends trimmed q and kind, and leaves q out when the search is empty', async () => {
    mockApi.listOrganizations.mockResolvedValue(page([makeOrganization()]));
    await renderWithClient(<DiscoverScreen />);
    await screen.findByText('StarkX');
    expect(lastListParams()).toEqual({ cursor: undefined });

    await fireEvent.press(screen.getByRole('button', { name: 'Companies' }));
    await waitFor(() => expect(lastListParams()).toEqual({ kind: 'company', cursor: undefined }));
    expect(screen.getByRole('button', { name: 'Companies' }).props.accessibilityState).toMatchObject({ selected: true });

    await fireEvent.changeText(screen.getByLabelText(SEARCH), '  stark  ');
    await waitFor(() => expect(lastListParams()).toEqual({ q: 'stark', kind: 'company', cursor: undefined }));

    // Only spaces: q is left out.
    await fireEvent.changeText(screen.getByLabelText(SEARCH), '   ');
    await waitFor(() => expect(lastListParams()).toEqual({ kind: 'company', cursor: undefined }));

    // Tapping the active tile clears the kind filter.
    await fireEvent.press(screen.getByRole('button', { name: 'Companies' }));
    await waitFor(() => expect(lastListParams()).toEqual({ cursor: undefined }));
  });

  it('shows "Clear filters" when nothing matches, and keeps the search field', async () => {
    mockApi.listOrganizations.mockResolvedValue(page([]));
    await renderWithClient(<DiscoverScreen />);
    expect(await screen.findByText(/check back later/)).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText(SEARCH), 'zzz');
    expect(await screen.findByRole('button', { name: 'Clear filters' })).toBeTruthy();
    expect(screen.getByLabelText(SEARCH).props.value).toBe('zzz');

    await fireEvent.press(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await screen.findByText(/check back later/)).toBeTruthy();
    expect(screen.getByLabelText(SEARCH).props.value).toBe('');
    expect(lastListParams()).toEqual({ cursor: undefined });
  });
});

describe('buildOrganizationFilters', () => {
  it('trims, caps at 100 characters and omits empty values', () => {
    expect(buildOrganizationFilters('', null)).toEqual({});
    expect(buildOrganizationFilters('  ', 'team')).toEqual({ kind: 'team' });
    expect(buildOrganizationFilters(` ${'a'.repeat(120)} `, null)).toEqual({ q: 'a'.repeat(100) });
  });
});
