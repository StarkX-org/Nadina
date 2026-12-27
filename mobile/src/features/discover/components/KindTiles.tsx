import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { OrganizationKind } from '@/api/types';
import { Icon, gradientEnd, gradientStart, useTheme, type GradientStops, type IconName } from '@/components/ui';

type KindTilesProps = {
  selected: OrganizationKind | null;
  /** Called with the tapped kind, or `null` when the already selected tile is tapped. */
  onChange: (kind: OrganizationKind | null) => void;
};

type TileConfig = { kind: OrganizationKind; label: string; icon: IconName; gradient: GradientStops };

export function KindTiles({ selected, onChange }: KindTilesProps) {
  const theme = useTheme();
  const tiles: TileConfig[] = [
    { kind: 'company', label: 'Companies', icon: 'briefcase', gradient: theme.gradients.companyTile },
    { kind: 'team', label: 'Teams', icon: 'users', gradient: theme.gradients.teamTile },
  ];

  return (
    <View style={[styles.row, { gap: theme.spacing.sm }]}>
      {tiles.map((tile) => {
        const isSelected = selected === tile.kind;
        return (
          <Pressable
            key={tile.kind}
            accessibilityRole="button"
            accessibilityLabel={tile.label}
            accessibilityState={{ selected: isSelected }}
            onPress={() => onChange(isSelected ? null : tile.kind)}
            style={({ pressed }) => [
              styles.outline,
              {
                borderRadius: theme.radius.md + 3,
                borderColor: isSelected ? theme.colors.navy : 'transparent',
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <LinearGradient
              colors={tile.gradient}
              start={gradientStart}
              end={gradientEnd}
              style={[styles.tile, { borderRadius: theme.radius.md, padding: theme.spacing.sm + 4 }]}
            >
              <View style={styles.watermark}>
                <Icon name={tile.icon} size={56} color="rgba(255,255,255,0.18)" />
              </View>
              <Icon name={tile.icon} size={22} color={theme.colors.onPrimary} />
              <Text style={{ color: theme.colors.onPrimary, fontSize: theme.fontSize.md, fontWeight: '700' }}>
                {tile.label}
              </Text>
            </LinearGradient>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  outline: { flex: 1, borderWidth: 3, padding: 2 },
  tile: { height: 84, justifyContent: 'space-between', overflow: 'hidden' },
  watermark: { position: 'absolute', right: -6, bottom: -8 },
});
