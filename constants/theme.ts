// Dokodo (独行道) Design System — "Heart-Rate Instrument, softened"
// Deep charcoal surfaces, a vermillion seal-red primary anchor, the coral
// heartbeat reserved for live HR, and the HR-zone spectrum as the functional
// color language. Numerics stay monospace so digits read like a monitor.

/**
 * Color palette — dark "instrument" theme.
 * Ink → surface → elevated form three depth layers. The coral `primary`/`live`
 * anchor is the heartbeat; the HR-zone spectrum (hrZone1..5) carries intensity.
 */
export const colors = {
  // Backgrounds (depth layers)
  background: '#0C0D10',          // Ink — app background (OLED-friendly)
  backgroundSecondary: '#15171C', // Surface — cards
  backgroundTertiary: '#1E2128',  // Elevated — raised cards, inputs, sheets
  backgroundElevated: '#0A0B0E',  // Sheet/modal backdrop (deepest)

  // Accent / Brand — vermillion seal-red (朱), the samurai signature
  primary: '#D93A2B',            // Vermillion — primary actions / brand anchor
  primaryDark: '#B72E22',        // Pressed state
  primaryLight: '#E5604F',       // Hover / subtle accents
  primaryMuted: 'rgba(217, 58, 43, 0.15)', // Tinted backgrounds
  vermillion: '#D93A2B',         // Explicit alias for brand references

  // Semantic alias for the heartbeat / live HR signal
  live: '#FF4D5E',
  liveMuted: 'rgba(255, 77, 94, 0.15)',

  // Success / PR celebration
  success: '#46C26B',
  successMuted: 'rgba(70, 194, 107, 0.15)',

  // Warning / Caution
  warning: '#E8A93B',
  warningMuted: 'rgba(232, 169, 59, 0.15)',

  // Error / Destructive (distinct crimson so red CTAs ≠ errors)
  error: '#E5484D',
  errorMuted: 'rgba(229, 72, 77, 0.15)',

  // Info
  info: '#5B8DEF',
  infoMuted: 'rgba(91, 141, 239, 0.15)',

  // Text
  textPrimary: '#F2F4F7',        // Near-white main text
  textSecondary: '#A3ABB6',      // Muted labels
  textTertiary: '#6E7681',       // Ghost text / placeholders / inactive
  textInverse: '#FFFFFF',        // Text on coral / colored fills

  // Borders & Dividers
  border: '#2A2E37',
  borderLight: '#3A3F4A',

  // Heart Rate Zones (Polar H10) — the functional intensity spectrum
  hrZone1: '#4F8DF7',  // Recovery / Very Light (blue)
  hrZone2: '#2FB6A3',  // Easy / Fat Burn (teal)
  hrZone3: '#E8C13B',  // Aerobic / Moderate (amber)
  hrZone4: '#F0883E',  // Hard / Cardio (orange)
  hrZone5: '#FF4D5E',  // Max / Peak (red — ties to the heartbeat)

  // Miscellaneous
  overlay: 'rgba(0, 0, 0, 0.7)',
  transparent: 'transparent',
  white: '#FFFFFF',
  black: '#000000',
} as const;

/** Ordered HR-zone spectrum for bars, rings and legends. */
export const hrZoneSpectrum = [
  colors.hrZone1,
  colors.hrZone2,
  colors.hrZone3,
  colors.hrZone4,
  colors.hrZone5,
] as const;

/**
 * Set-type indicator colors. Deliberately outside the HR-zone spectrum
 * (pink/purple) so a set marker is never confused with an intensity zone.
 */
export const setTypeColors = {
  normal: colors.textSecondary,
  warmup: colors.textTertiary,
  topset: colors.warning,   // amber
  dropset: '#E0556E',       // pink
  failure: colors.error,    // crimson
  myoreps: '#A06CD5',       // purple
} as const;

/**
 * Kanji accents — quiet identity glyphs (spec §2). Use sparingly:
 * section headers, watermarks, the hanko "done" stamp.
 */
export const kanji = {
  wordmark: '独行道',
  capture: '捕',
  way: '道',
  execute: '戦',
  reflect: '心',
  done: '完',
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
  card: 18,   // soft-skin card radius (hybrid skin decision, spec §2)
  full: 9999,
} as const;

/**
 * Typography — three roles:
 *   display → Space Grotesk (headings, titles, big labels)
 *   data    → JetBrains Mono (BPM, weights, reps, timers — tabular numerics)
 *   body    → Inter (body, labels, buttons)
 * Loaded via @expo-google-fonts in app/_layout.tsx.
 */
export const typography = {
  // Font families
  fontFamily: {
    // Body / UI (Inter)
    regular: 'Inter_400Regular',
    medium: 'Inter_500Medium',
    semibold: 'Inter_600SemiBold',
    bold: 'Inter_700Bold',
    // Display (Space Grotesk)
    display: 'SpaceGrotesk_600SemiBold',
    displayMedium: 'SpaceGrotesk_500Medium',
    displayBold: 'SpaceGrotesk_700Bold',
    // Data / numeric (JetBrains Mono)
    mono: 'JetBrainsMono_500Medium',
    monoSemibold: 'JetBrainsMono_600SemiBold',
    monoBold: 'JetBrainsMono_700Bold',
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
    '6xl': 64,
  },

  // Line heights
  lineHeight: {
    tight: 1.1,
    normal: 1.4,
    relaxed: 1.6,
  },

  // Font weights (fallback when custom fonts aren't yet loaded)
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
  // Headings (Space Grotesk)
  h1: {
    fontFamily: typography.fontFamily.displayBold,
    fontSize: typography.fontSize['4xl'],
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    lineHeight: typography.fontSize['4xl'] * typography.lineHeight.tight,
  },
  h2: {
    fontFamily: typography.fontFamily.displayBold,
    fontSize: typography.fontSize['3xl'],
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    lineHeight: typography.fontSize['3xl'] * typography.lineHeight.tight,
  },
  h3: {
    fontFamily: typography.fontFamily.display,
    fontSize: typography.fontSize['2xl'],
    fontWeight: typography.fontWeight.semibold,
    color: colors.textPrimary,
    lineHeight: typography.fontSize['2xl'] * typography.lineHeight.tight,
  },
  h4: {
    fontFamily: typography.fontFamily.display,
    fontSize: typography.fontSize.xl,
    fontWeight: typography.fontWeight.semibold,
    color: colors.textPrimary,
    lineHeight: typography.fontSize.xl * typography.lineHeight.normal,
  },

  // Body text (Inter)
  body: {
    fontFamily: typography.fontFamily.regular,
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.regular,
    color: colors.textPrimary,
    lineHeight: typography.fontSize.md * typography.lineHeight.normal,
  },
  bodySmall: {
    fontFamily: typography.fontFamily.regular,
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.regular,
    color: colors.textSecondary,
    lineHeight: typography.fontSize.sm * typography.lineHeight.normal,
  },

  // Labels / eyebrows (Inter, uppercase)
  label: {
    fontFamily: typography.fontFamily.semibold,
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.semibold,
    color: colors.textSecondary,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.8,
  },
  labelSmall: {
    fontFamily: typography.fontFamily.semibold,
    fontSize: typography.fontSize.xs,
    fontWeight: typography.fontWeight.semibold,
    color: colors.textTertiary,
    textTransform: 'uppercase' as const,
    letterSpacing: 1,
  },

  // Data display (JetBrains Mono — tabular monitor readouts)
  dataHuge: {
    fontFamily: typography.fontFamily.monoBold,
    fontSize: typography.fontSize['6xl'],
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
  },
  dataLarge: {
    fontFamily: typography.fontFamily.monoBold,
    fontSize: typography.fontSize['5xl'],
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
  },
  dataMedium: {
    fontFamily: typography.fontFamily.monoSemibold,
    fontSize: typography.fontSize['2xl'],
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
  },
  dataSmall: {
    fontFamily: typography.fontFamily.mono,
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.medium,
    color: colors.textPrimary,
  },

  // Buttons (Inter)
  button: {
    fontFamily: typography.fontFamily.semibold,
    fontSize: typography.fontSize.lg,
    fontWeight: typography.fontWeight.semibold,
    color: colors.textInverse,
  },
  buttonSmall: {
    fontFamily: typography.fontFamily.semibold,
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.semibold,
    color: colors.textInverse,
  },
} as const;

/** The Google Font modules used by the app, for useFonts() in _layout. */
export const fontAssets = {
  display: ['SpaceGrotesk_500Medium', 'SpaceGrotesk_600SemiBold', 'SpaceGrotesk_700Bold'],
  data: ['JetBrainsMono_500Medium', 'JetBrainsMono_600SemiBold', 'JetBrainsMono_700Bold'],
  body: ['Inter_400Regular', 'Inter_500Medium', 'Inter_600SemiBold', 'Inter_700Bold'],
} as const;

/**
 * Shadow styles for elevation.
 */
export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  glow: {
    shadowColor: colors.live,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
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
  hrZoneSpectrum,
  kanji,
  spacing,
  borderRadius,
  typography,
  textStyles,
  fontAssets,
  shadows,
  animation,
  tabBar,
} as const;

export type Theme = typeof theme;
export default theme;
