import { useColorScheme } from 'react-native';

/**
 * Minimal design tokens. Placeholder values until the Figma designs land;
 * components read colors and spacing only through `useTheme()`, so swapping
 * the palette here restyles every shared component.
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
};

export type Theme = {
  colors: ThemeColors;
  spacing: { xs: number; sm: number; md: number; lg: number; xl: number };
  radius: { sm: number; md: number };
  fontSize: { sm: number; md: number; lg: number; xl: number };
};

const shared = {
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  radius: { sm: 6, md: 12 },
  fontSize: { sm: 13, md: 16, lg: 18, xl: 22 },
} as const;

export const lightTheme: Theme = {
  ...shared,
  colors: {
    background: '#FFFFFF',
    surface: '#F4F6F8',
    text: '#111827',
    textMuted: '#6B7280',
    primary: '#2563EB',
    onPrimary: '#FFFFFF',
    danger: '#DC2626',
    border: '#E5E7EB',
  },
};

export const darkTheme: Theme = {
  ...shared,
  colors: {
    background: '#0B0F17',
    surface: '#161B26',
    text: '#F3F4F6',
    textMuted: '#9CA3AF',
    primary: '#60A5FA',
    onPrimary: '#0B0F17',
    danger: '#F87171',
    border: '#273042',
  },
};

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? darkTheme : lightTheme;
}
