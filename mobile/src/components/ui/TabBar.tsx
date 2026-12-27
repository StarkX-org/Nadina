import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, type IconName } from './Icon';
import { gradientEnd, gradientStart, useTheme } from './theme';

const ICONS: Record<string, IconName> = {
  feed: 'home',
  discover: 'compass',
  profile: 'user',
};

/** The route drawn as the raised gradient circle in the centre. */
const CENTER_ROUTE = 'discover';
const BAR_HEIGHT = 60;
const CENTER_SIZE = 64;

/**
 * Icon-only bottom bar: Feed, a raised Discover circle, Profile.
 * Labels are not shown but every item keeps an accessibility label.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const theme = useTheme();

  return (
    <View
      role="tablist"
      style={[
        styles.bar,
        {
          backgroundColor: theme.colors.surface,
          height: BAR_HEIGHT + insets.bottom,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const focused = index === state.index;
        const options = descriptors[route.key]?.options;
        const label = options?.tabBarAccessibilityLabel ?? options?.title ?? route.name;
        const icon = ICONS[route.name] ?? 'circle';

        const onPress = () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        };
        const onLongPress = () => {
          emitter.emit({ type: 'tabLongPress', target: route.key });
        };

        if (route.name === CENTER_ROUTE) {
          return (
            <Pressable
              key={route.key}
              role="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: focused }}
              onPress={onPress}
              onLongPress={onLongPress}
              style={styles.item}
            >
              <LinearGradient
                colors={theme.gradients.action}
                start={gradientStart}
                end={gradientEnd}
                style={[styles.center, { shadowColor: theme.gradients.action[1] }]}
              >
                <Icon name={icon} size={28} color={theme.colors.onPrimary} />
              </LinearGradient>
            </Pressable>
          );
        }

        const color = focused ? theme.colors.primary : theme.colors.tabInactive;
        return (
          <Pressable
            key={route.key}
            role="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: focused }}
            onPress={onPress}
            onLongPress={onLongPress}
            style={styles.item}
          >
            <Icon name={icon} size={24} color={color} />
            <View style={[styles.dot, { backgroundColor: focused ? theme.colors.primary : 'transparent' }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -2 },
    elevation: 8,
  },
  item: { flex: 1, height: BAR_HEIGHT, alignItems: 'center', justifyContent: 'center', gap: 4 },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
  center: {
    width: CENTER_SIZE,
    height: CENTER_SIZE,
    borderRadius: CENTER_SIZE / 2,
    marginTop: -CENTER_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
});
