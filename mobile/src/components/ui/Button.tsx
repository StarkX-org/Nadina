import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, type IconName } from './Icon';
import { gradientEnd, gradientStart, useTheme } from './theme';

export type ButtonVariant = 'primary' | 'compact';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Optional Feather icon shown next to the label. */
  icon?: IconName;
  /** Which side of the label the icon sits on. Default `left`. */
  iconPosition?: 'left' | 'right';
  /**
   * `primary` (default): full-size pill with the orange-to-red gradient.
   * `compact`: small solid deep-red pill, e.g. Follow on a card.
   */
  variant?: ButtonVariant;
  /** Screen-reader label when the visible label is not specific enough. Defaults to `label`. */
  accessibilityLabel?: string;
};

const COMPACT_HEIGHT = 32;
/** Expands the compact button's touch area to at least 44pt. */
const COMPACT_HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 };

export function Button({
  label,
  onPress,
  disabled,
  style,
  icon,
  iconPosition = 'left',
  variant = 'primary',
  accessibilityLabel,
}: ButtonProps) {
  const theme = useTheme();
  const compact = variant === 'compact';
  const fontSize = compact ? theme.fontSize.sm : theme.fontSize.md;
  const iconNode = icon ? <Icon name={icon} size={compact ? 14 : 18} color={theme.colors.onPrimary} /> : null;

  const content = (
    <View style={[styles.content, { gap: compact ? theme.spacing.xs : theme.spacing.sm }]}>
      {iconPosition === 'left' ? iconNode : null}
      <Text style={{ color: theme.colors.onPrimary, fontSize, fontWeight: '700' }}>{label}</Text>
      {iconPosition === 'right' ? iconNode : null}
    </View>
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={compact ? COMPACT_HIT_SLOP : undefined}
      style={({ pressed }) => [
        styles.base,
        {
          borderRadius: theme.radius.pill,
          minHeight: compact ? COMPACT_HEIGHT : 48,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
        compact && { backgroundColor: theme.colors.primary },
        style,
      ]}
    >
      {compact ? (
        <View style={[styles.fill, { paddingHorizontal: theme.spacing.md - 2 }]}>{content}</View>
      ) : (
        <LinearGradient
          colors={theme.gradients.action}
          start={gradientStart}
          end={gradientEnd}
          style={[styles.fill, { paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.sm }]}
        >
          {content}
        </LinearGradient>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { overflow: 'hidden' },
  fill: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
});
