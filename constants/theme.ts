// FitnessTracker Design System
// Inspired by Strong App + Hevy dark themes with premium blue accents

/**
 * Color palette — Dark theme with electric blue accent.
 * Near-black backgrounds, blue-gray cards, cyan highlights.
 */
export const colors = {
  // Backgrounds
  background: '#F5F5DC',         // Beige primary
  backgroundSecondary: '#EBEBD3', // Slightly darker for cards
  backgroundTertiary: '#E1E1C9',  // Card hover / elevated surfaces
  backgroundElevated: '#F5F5DC',  // Modal, sheet overlays

  // Accent / Brand
  primary: '#228B22',            // Forest green — primary actions
  primaryDark: '#006400',        // Pressed state
  primaryLight: '#32CD32',       // Hover / subtle accents
  primaryMuted: 'rgba(34, 139, 34, 0.15)', // Backgrounds with tint

  // Success / PR celebration
  success: '#00E676',
  successMuted: 'rgba(0, 230, 118, 0.15)',

  // Warning / Caution
  warning: '#FFB300',
  warningMuted: 'rgba(255, 179, 0, 0.15)',

  // Error / Destructive
  error: '#FF5252',
  errorMuted: 'rgba(255, 82, 82, 0.15)',

  // Text
  textPrimary: '#003300',        // Dark green main text
  textSecondary: '#004D00',      // Medium green labels
  textTertiary: '#006600',       // Light green ghost text
  textInverse: '#F5F5DC',        // Beige text on green backgrounds

  // Borders & Dividers
  border: '#DCDCAA',
  borderLight: '#E6E6B8',

  // Heart Rate Zones (Polar integration)
  hrZone1: '#90CAF9',  // Rest / Very Light
  hrZone2: '#66BB6A',  // Light / Fat Burn
  hrZone3: '#FFEE58',  // Moderate
  hrZone4: '#FFA726',  // Hard / Cardio
  hrZone5: '#EF5350',  // Max / Peak

  // Miscellaneous
  overlay: 'rgba(0, 0, 0, 0.6)',
  transparent: 'transparent',
  white: '#FFFFFF',
  black: '#000000',
} as const;

/**
 * Spacing scale — 4px base grid.
 */
export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
  '5xl': 48,
  '6xl': 64,
  '7xl': 80,
} as const;

/**
 * Border radii
 */
export const borderRadius = {
  none: 0,
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  '2xl': 20,
  '3xl': 24,
  full: 9999,
} as const;

/**
 * Typography scale — Using system fonts initially, Google Fonts (Inter) added later.
 */
export const typography = {
  // Font families
  fontFamily: {
    regular: 'System',
    medium: 'System',
    semibold: 'System',
    bold: 'System',
  },

  // Font sizes
  fontSize: {
    xs: 11,
    sm: 13,
    md: 15,
    lg: 17,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
    '4xl': 36,
    '5xl': 48,
  },

  // Line heights
  lineHeight: {
    tight: 1.1,
    normal: 1.4,
    relaxed: 1.6,
  },

  // Font weights
  fontWeight: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    extrabold: '800' as const,
  },
} as const;

/**
 * Pre-composed text styles for common usage.
 */
export const textStyles = {
  // Headings
  h1: {
    fontSize: typography.fontSize['4xl'],
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    lineHeight: typography.fontSize['4xl'] * typography.lineHeight.tight,
  },
  h2: {
    fontSize: typography.fontSize['3xl'],
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    lineHeight: typography.fontSize['3xl'] * typography.lineHeight.tight,
  },
  h3: {
    fontSize: typography.fontSize['2xl'],
    fontWeight: typography.fontWeight.semibold,
    color: colors.textPrimary,
    lineHeight: typography.fontSize['2xl'] * typography.lineHeight.tight,
  },
  h4: {
    fontSize: typography.fontSize.xl,
    fontWeight: typography.fontWeight.semibold,
    color: colors.textPrimary,
    lineHeight: typography.fontSize.xl * typography.lineHeight.normal,
  },

  // Body text
  body: {
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.regular,
    color: colors.textPrimary,
    lineHeight: typography.fontSize.md * typography.lineHeight.normal,
  },
  bodySmall: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.regular,
    color: colors.textSecondary,
    lineHeight: typography.fontSize.sm * typography.lineHeight.normal,
  },

  // Labels
  label: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.medium,
    color: colors.textSecondary,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.8,
  },
  labelSmall: {
    fontSize: typography.fontSize.xs,
    fontWeight: typography.fontWeight.medium,
    color: colors.textTertiary,
    textTransform: 'uppercase' as const,
    letterSpacing: 1,
  },

  // Data display
  dataLarge: {
    fontSize: typography.fontSize['5xl'],
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
  },
  dataMedium: {
    fontSize: typography.fontSize['2xl'],
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
  },

  // Buttons
  button: {
    fontSize: typography.fontSize.lg,
    fontWeight: typography.fontWeight.semibold,
    color: colors.textInverse,
  },
  buttonSmall: {
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.semibold,
    color: colors.textInverse,
  },
} as const;

/**
 * Shadow styles for elevation.
 */
export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  glow: {
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
} as const;

/**
 * Animation durations (ms)
 */
export const animation = {
  fast: 150,
  normal: 250,
  slow: 400,
  spring: {
    damping: 15,
    stiffness: 150,
    mass: 1,
  },
} as const;

/**
 * Tab bar configuration
 */
export const tabBar = {
  height: 85,
  iconSize: 24,
  labelSize: 10,
  activeColor: colors.primary,
  inactiveColor: colors.textTertiary,
  backgroundColor: colors.backgroundSecondary,
  borderColor: colors.border,
} as const;

/**
 * Complete theme object for convenience.
 */
const theme = {
  colors,
  spacing,
  borderRadius,
  typography,
  textStyles,
  shadows,
  animation,
  tabBar,
} as const;

export type Theme = typeof theme;
export default theme;
