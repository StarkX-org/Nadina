import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Organization, Publication, PublicationCategory } from '@/api/types';
import { useTheme } from '@/components/ui';
import { OrganizationAvatar } from './OrganizationAvatar';

const CATEGORY_LABELS: Record<PublicationCategory, string> = {
  post: 'Post',
  announcement: 'Announcement',
  course: 'Course',
  training: 'Training',
  event: 'Event',
};

export const categoryLabel = (category: PublicationCategory) => CATEGORY_LABELS[category] ?? category;

export function formatPublishedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Lines of body shown when the card opens the full post. */
const LIST_BODY_LINES = 3;

type PublicationCardProps = {
  publication: Pick<Publication, 'category' | 'title' | 'body' | 'publishedAt'>;
  /** Optional row at the top with the organization's letter circle and name. Omit to hide it. */
  organization?: Pick<Organization, 'id' | 'name'> | null;
  /** Makes the whole card a button, e.g. to open the publication. */
  onPress?: () => void;
  /**
   * Maximum body lines. Defaults to 3 when the card has `onPress` (the full text is
   * one tap away) and to the full body otherwise.
   */
  bodyNumberOfLines?: number;
};

/** White card with a publication's category, title, body and date. */
export function PublicationCard({ publication, organization, onPress, bodyNumberOfLines }: PublicationCardProps) {
  const theme = useTheme();
  const category = categoryLabel(publication.category);
  const date = formatPublishedDate(publication.publishedAt);
  const lines = bodyNumberOfLines ?? (onPress ? LIST_BODY_LINES : undefined);

  const content = (
    <>
      {organization ? (
        <View style={[styles.orgRow, { gap: theme.spacing.sm, marginBottom: theme.spacing.xs }]}>
          <OrganizationAvatar organization={organization} size={36} />
          <Text
            numberOfLines={1}
            style={[styles.orgName, { color: theme.colors.text, fontSize: theme.fontSize.md, fontWeight: '700' }]}
          >
            {organization.name}
          </Text>
        </View>
      ) : null}
      <View style={styles.meta}>
        <View
          style={{
            backgroundColor: theme.colors.primarySoft,
            borderRadius: theme.radius.pill,
            paddingHorizontal: theme.spacing.sm + 2,
            paddingVertical: 3,
          }}
        >
          <Text style={{ color: theme.colors.primary, fontSize: theme.fontSize.sm, fontWeight: '700' }}>{category}</Text>
        </View>
        <Text style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm }}>{date}</Text>
      </View>
      <Text style={{ color: theme.colors.text, fontSize: theme.fontSize.md, fontWeight: '700', marginTop: 4 }}>
        {publication.title}
      </Text>
      <Text numberOfLines={lines} style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm, lineHeight: 20 }}>
        {publication.body}
      </Text>
    </>
  );

  const cardStyle = [
    styles.card,
    { backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, padding: theme.spacing.md, gap: theme.spacing.xs },
  ];

  if (!onPress) return <View style={cardStyle}>{content}</View>;

  const label = [category, publication.title, organization ? `from ${organization.name}` : null, date]
    .filter(Boolean)
    .join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Opens the post"
      onPress={onPress}
      style={({ pressed }) => [cardStyle, { opacity: pressed ? 0.8 : 1 }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {},
  orgRow: { flexDirection: 'row', alignItems: 'center' },
  orgName: { flex: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
