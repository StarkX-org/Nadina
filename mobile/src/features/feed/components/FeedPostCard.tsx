import type { Publication } from '@/api/types';
import { PublicationCard } from '@/features/discover/components/PublicationCard';
import { useOrganization } from '@/features/discover/queries';

type FeedPostCardProps = {
  publication: Publication;
  onPress: () => void;
};

/**
 * A feed card with the organization row. The feed sends only `organizationId`, so
 * the name comes from `useOrganization`, which is cached and shared between cards.
 * While it loads, or if it fails, the card shows without the row.
 */
export function FeedPostCard({ publication, onPress }: FeedPostCardProps) {
  const organization = useOrganization(publication.organizationId);
  return <PublicationCard publication={publication} organization={organization.data ?? null} onPress={onPress} />;
}
