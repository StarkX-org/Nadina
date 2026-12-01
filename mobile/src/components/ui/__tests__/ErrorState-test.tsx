import { fireEvent, render, screen } from '@testing-library/react-native';
import { NetworkError } from '@/api/errors';
import { ErrorState } from '../ErrorState';

describe('<ErrorState />', () => {
  it('shows a friendly message for network errors and calls onRetry', async () => {
    const onRetry = jest.fn();
    await render(<ErrorState error={new NetworkError({ method: 'GET', path: '/me/feed' })} onRetry={onRetry} />);

    expect(screen.getByText('Check your connection and try again.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('hides the retry button when no handler is given', async () => {
    await render(<ErrorState message="Custom message" />);
    expect(screen.getByText('Custom message')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
