import { useRef } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import type { Organization } from '@/api/types';
import { Button } from '@/components/ui';
import { useSetFollowing } from '../queries';
import type { FollowResult } from '../useFollowBanner';

type FollowButtonProps = {
  organization: Pick<Organization, 'id' | 'name' | 'isFollowed'>;
  variant?: 'primary' | 'compact';
  /** Told when a request starts and how it ended, e.g. to show the failure banner. */
  onResult?: (result: FollowResult) => void;
  style?: StyleProp<ViewStyle>;
};

/**
 * Follow / Following toggle shared by Discover and the organization screen.
 * Shows the state the server last confirmed (no optimistic update) and sends
 * one request at a time: it is disabled while a request runs, and a ref also
 * blocks a second tap that lands before the disabled state renders.
 */
export function FollowButton({ organization, variant = 'compact', onResult, style }: FollowButtonProps) {
  const setFollowing = useSetFollowing(organization.id);
  const inFlight = useRef(false);
  const following = organization.isFollowed;

  const toggle = () => {
    if (inFlight.current) return;
    inFlight.current = true;
    const follow = !following;
    onResult?.({ status: 'pending', follow });
    setFollowing.mutate(follow, {
      onSuccess: () => onResult?.({ status: 'success', follow }),
      onError: () => onResult?.({ status: 'error', follow }),
      onSettled: () => {
        inFlight.current = false;
      },
    });
  };

  return (
    <Button
      variant={variant}
      label={following ? 'Following' : 'Follow'}
      icon={following ? 'check' : 'plus'}
      iconPosition="right"
      accessibilityLabel={following ? `Following ${organization.name}. Unfollow` : `Follow ${organization.name}`}
      disabled={setFollowing.isPending}
      onPress={toggle}
      style={style}
    />
  );
}
