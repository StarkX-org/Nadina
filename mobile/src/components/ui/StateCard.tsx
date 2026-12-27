import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View, type AccessibilityRole, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, type IconName } from './Icon';
import { gradientEnd, gradientStart, useTheme } from './theme';

type StateCardProps = {
  icon: IconName;
  /**
   * `gradient`: white icon on an orange gradient disc inside the soft circle (empty states).
   * `soft`: deep-red icon directly on the soft circle (error states).
   */
  iconStyle: 'gradient' | 'soft';
  accessibilityRole?: AccessibilityRole;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** White rounded card with a round icon, shared by `EmptyState` and `ErrorState`. */
export function StateCard({ icon, iconStyle, accessibilityRole, style, children }: StateCardProps) {
  const theme = useTheme();
  return (
    <View style={[styles.container, { padding: theme.spacing.md }, style]} accessibilityRole={accessibilityRole}>
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.surface,
            borderRadius: theme.radius.md,
            padding: theme.spacing.lg,
            gap: theme.spacing.sm,
          },
        ]}
      >
        <View style={[styles.halo, { backgroundColor: theme.colors.primarySoft, marginBottom: theme.spacing.sm }]}>
          {iconStyle === 'gradient' ? (
            <LinearGradient colors={theme.gradients.action} start={gradientStart} end={gradientEnd} style={styles.disc}>
              <Icon name={icon} size={30} color={theme.colors.onPrimary} />
            </LinearGradient>
          ) : (
            <Icon name={icon} size={36} color={theme.colors.primary} />
          )}
        </View>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center' },
  card: { alignSelf: 'stretch', alignItems: 'center' },
  halo: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center' },
  disc: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
});
