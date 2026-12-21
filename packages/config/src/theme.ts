// ──────────────────────────────────────────────
// Theme — Brand design tokens for Shree Ram Motors
// ──────────────────────────────────────────────

export const colors = {
  navy: {
    50: '#F1F5F9',
    100: '#E2E8F0',
    200: '#CBD5E1',
    300: '#94A3B8',
    400: '#64748B',
    500: '#1E293B', // secondary slate
    600: '#162033',
    700: '#0F172A', // primary navy
    800: '#0B1120',
    900: '#070B14',
  },
  orange: {
    50: '#FFF7ED',
    100: '#FFEDD5',
    200: '#FED7AA',
    300: '#FDBA74',
    400: '#FB923C',
    500: '#EA580C', // accent orange
    600: '#C2410C',
    700: '#9A3412',
    800: '#7C2D12',
    900: '#431407',
  },

  white: '#FFFFFF',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  border: '#E2E8F0',
  textPrimary: '#111827',
  textSecondary: '#64748B',
  textMuted: '#94A3B8',

  success: '#15803D',
  warning: '#B45309',
  error: '#B91C1C',
  info: '#1D4ED8',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  '2xl': 48,
  '3xl': 64,
} as const;

export const borderRadius = {
  sm: 4,
  md: 6,
  lg: 8,
  xl: 12,
  full: 9999,
} as const;

export const fontFamily = {
  heading: '"Manrope", system-ui, -apple-system, sans-serif',
  sans: '"Inter", system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
} as const;

export const fontSize = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 20,
  '2xl': 24,
  '3xl': 30,
  '4xl': 36,
} as const;

export const shadows = {
  sm: '0 1px 2px 0 rgba(15, 23, 42, 0.04)',
  md: '0 4px 6px -1px rgba(15, 23, 42, 0.06)',
  lg: '0 10px 15px -3px rgba(15, 23, 42, 0.08)',
  xl: '0 20px 25px -5px rgba(15, 23, 42, 0.1)',
} as const;

export const theme = {
  colors,
  spacing,
  borderRadius,
  fontFamily,
  fontSize,
  shadows,
} as const;
