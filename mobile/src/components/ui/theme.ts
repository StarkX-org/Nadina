/**
 * Design tokens for the Nadina design. Components read colors, gradients and
 * spacing only through `useTheme()`, so changing a value here restyles every
 * shared component.
 */

export type ThemeColors = {
  background: string;
  surface: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  danger: string;
  border: string;
  navy: string;
  primarySoft: string;
  tabInactive: string;
};

/** At least two stops, the shape `expo-linear-gradient` expects for `colors`. */
export type GradientStops = readonly [string, string, ...string[]];

export type ThemeGradients = {
  action: GradientStops;
  companyTile: GradientStops;
  teamTile: GradientStops;
  header: GradientStops;
};

export type Theme = {
  colors: ThemeColors;
  /** All gradients run top-left to bottom-right: use `gradientStart` / `gradientEnd`. */
  gradients: ThemeGradients;
  /** Background colours for first-letter circles, picked consistently per organization id. */
  avatarColors: readonly string[];
  spacing: { xs: number; sm: number; md: number; lg: number; xl: number };
  radius: { sm: number; md: number; pill: number };
  fontSize: { sm: number; md: number; lg: number; xl: number };
};

/** Start and end points for a top-left to bottom-right `LinearGradient`. */
export const gradientStart = { x: 0, y: 0 } as const;
export const gradientEnd = { x: 1, y: 1 } as const;

export const lightTheme: Theme = {
  colors: {
    background: '#F7F4EE',
    surface: '#FFFFFF',
    text: '#0B1A33',
    textMuted: '#6B7289',
    primary: '#800C1F',
    onPrimary: '#FFFFFF',
    danger: '#800C1F',
    border: '#E8E3D8',
    navy: '#13274C',
    primarySoft: '#F9E7E9',
    tabInactive: '#8D93A8',
  },
  gradients: {
    action: ['#FF8A3D', '#D42A30'],
    companyTile: ['#B01C33', '#6E0A1B'],
    teamTile: ['#7396DB', '#3F63A8'],
    header: ['#2D4A82', '#13274C'],
  },
  avatarColors: ['#13274C', '#800C1F', '#3F63A8', '#1F7A6B', '#9A1B3C'],
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  radius: { sm: 12, md: 20, pill: 999 },
  fontSize: { sm: 13, md: 16, lg: 18, xl: 22 },
};

/** The design has no dark version, so this always returns the light theme. */
export function useTheme(): Theme {
  return lightTheme;
}
