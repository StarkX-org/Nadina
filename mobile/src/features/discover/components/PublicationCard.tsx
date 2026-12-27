import { StyleSheet, Text, View } from 'react-native';
import type { Publication, PublicationCategory } from '@/api/types';
import { useTheme } from '@/components/ui';

const CATEGORY_LABELS: Record<PublicationCategory, string> = {
  post: 'Post',
  announcement: 'Announcement',
  course: 'Course',
  training: 'Training',
  event: 'Event',
};

export function formatPublishedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

type PublicationCardProps = {
  publication: Pick<Publication, 'category' | 'title' | 'body' | 'publishedAt'>;
};

/** White card with a publication's category, title, body and date. */
export function PublicationCard({ publication }: PublicationCardProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, padding: theme.spacing.md, gap: theme.spacing.xs },
      ]}
    >
      <View style={styles.meta}>
        <View
          style={{
            backgroundColor: theme.colors.primarySoft,
            borderRadius: theme.radius.pill,
            paddingHorizontal: theme.spacing.sm + 2,
            paddingVertical: 3,
          }}
        >
          <Text style={{ color: theme.colors.primary, fontSize: theme.fontSize.sm, fontWeight: '700' }}>
            {CATEGORY_LABELS[publication.category] ?? publication.category}
          </Text>
        </View>
        <Text style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm }}>
          {formatPublishedDate(publication.publishedAt)}
        </Text>
      </View>
      <Text style={{ color: theme.colors.text, fontSize: theme.fontSize.md, fontWeight: '700', marginTop: 4 }}>
        {publication.title}
      </Text>
      <Text style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm, lineHeight: 20 }}>{publication.body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {},
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
