import type { StyleProp, ViewStyle } from 'react-native';
import type { Organization } from '@/api/types';
import { Button } from '@/components/ui';
import { useSetFollowing } from '../queries';

type FollowButtonProps = {
  organization: Pick<Organization, 'id' | 'name' | 'isFollowed'>;
  variant?: 'primary' | 'compact';
  style?: StyleProp<ViewStyle>;
};

/**
 * Follow / Following toggle. Shows the state the server last returned and is
 * disabled while a request runs.
 */
export function FollowButton({ organization, variant = 'compact', style }: FollowButtonProps) {
  const setFollowing = useSetFollowing(organization.id);
  const following = organization.isFollowed;

  return (
    <Button
      variant={variant}
      label={following ? 'Following' : 'Follow'}
      icon={following ? 'check' : 'plus'}
      iconPosition="right"
      accessibilityLabel={following ? `Following ${organization.name}. Unfollow` : `Follow ${organization.name}`}
      disabled={setFollowing.isPending}
      onPress={() => setFollowing.mutate(!following)}
      style={style}
    />
  );
}
