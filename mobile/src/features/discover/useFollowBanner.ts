import { useCallback, useState } from 'react';

export type FollowResult = { status: 'pending' | 'success' | 'error'; follow: boolean };

/**
 * Screen-level state for the follow failure banner. Pass `onResult` to each
 * `FollowButton`; a new attempt or a success hides the banner.
 */
export function useFollowBanner() {
  const [message, setMessage] = useState<string | null>(null);

  const onResult = useCallback(({ status, follow }: FollowResult) => {
    if (status === 'error') setMessage(follow ? "Couldn't follow. Try again." : "Couldn't unfollow. Try again.");
    else setMessage(null);
  }, []);

  const dismiss = useCallback(() => setMessage(null), []);

  return { message, onResult, dismiss };
}
