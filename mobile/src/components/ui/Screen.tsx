import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from './theme';

export type ScreenProps = {
  title?: string;
  children?: ReactNode;
  /** Scroll the content (default) or fill the screen, e.g. for state components. */
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Themed page container for placeholder screens. */
export function Screen({ title, children, scroll = true, style }: ScreenProps) {
  const theme = useTheme();
  const content = (
    <>
      {title ? (
        <Text
          accessibilityRole="header"
          style={{ color: theme.colors.text, fontSize: theme.fontSize.xl, fontWeight: '700' }}
        >
          {title}
        </Text>
      ) : null}
      {children}
    </>
  );
  const containerStyle = [{ padding: theme.spacing.md, gap: theme.spacing.md }, style];
  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      {scroll ? (
        <ScrollView contentContainerStyle={containerStyle}>{content}</ScrollView>
      ) : (
        <View style={[styles.root, containerStyle]}>{content}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
