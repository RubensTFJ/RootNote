import '@/global.css';

import { Platform } from 'react-native';

export const colors = {
  ink: '#CCCCCC',
  inkMuted: '#9D9D9D',
  canvas: '#181818',
  surface: '#151515',
  surfaceMuted: '#313131',
  sidebar: '#252526',
  line: '#2B2B2B',
  lineStrong: '#3C3C3C',
  forest: '#0078D4',
  forestHover: '#026EC1',
  leaf: '#4DAAFC',
  leafSoft: '#04395E',
  lime: '#DCDCAA',
  amber: '#D7BA7D',
  amberSoft: '#3B2E08',
  danger: '#F85149',
  dangerSoft: '#3D1D1D',
  syntaxFunction: '#DCDCAA',
  syntaxComment: '#6A9955',
  syntaxConst: '#4FC1FF',
  white: '#FFFFFF',
  shadow: 'rgba(0, 0, 0, 0.32)',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radius = { sm: 8, md: 12, lg: 18, pill: 999 } as const;

export const typography = {
  regular: Platform.select({ ios: 'System', default: 'sans-serif' }),
  display: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' }),
} as const;

// Compatibility exports for retained Expo helpers.
export const Colors = {
  light: { text: colors.ink, background: colors.canvas, backgroundElement: colors.surfaceMuted, backgroundSelected: colors.leafSoft, textSecondary: colors.inkMuted },
  dark: { text: colors.ink, background: colors.canvas, backgroundElement: colors.surfaceMuted, backgroundSelected: colors.leafSoft, textSecondary: colors.inkMuted },
} as const;
export type ThemeColor = keyof typeof Colors.light;
export const Fonts = { sans: typography.regular, serif: typography.display, rounded: typography.regular, mono: 'monospace' };
export const Spacing = { half: 2, one: 4, two: 8, three: 16, four: 24, five: 32, six: 64 } as const;
export const BottomTabInset = 0;
export const MaxContentWidth = 1200;
