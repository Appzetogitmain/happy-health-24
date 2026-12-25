import { isDark } from '@shared/theme';

/**
 * Material Design 3 token layer generated around HH24's Trust Blue seed (#176B87),
 * implementing surface-container hierarchy, strict tonal pairing, shape scale,
 * 4dp/8dp spacing, and window size classes from .claude/skills/material-3.
 */
export const md3Shape = {
  none: 0,
  extraSmall: 4,
  small: 8,
  medium: 12,
  large: 16,
  largeIncreased: 20,
  extraLarge: 28,
  extraLargeIncreased: 32,
  full: 9999,
} as const;

export const md3Space = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
} as const;

/**
 * Readable mobile-first typography scale (Inter, sentence case, open line-height).
 * Pairs one typeface with clear weight/contrast instead of cramped micro-labels.
 */
export const md3Type = {
  pageTitle: { size: 20, weight: 700 as const, tracking: -0.3 },
  sectionTitle: { size: 16, weight: 600 as const, tracking: -0.15 },
  cardTitle: { size: 15, weight: 600 as const, tracking: -0.1 },
  body: { size: 14, weight: 400 as const },
  meta: { size: 12.5, weight: 500 as const },
  caption: { size: 12, weight: 400 as const },
} as const;

export const md3Breakpoints = {
  medium: 600,
  expanded: 840,
  large: 1200,
  maxContentWidth: 1040,
} as const;

export type WindowClass = 'compact' | 'medium' | 'expanded';

export function windowClassOf(width: number): WindowClass {
  if (width >= md3Breakpoints.expanded) return 'expanded';
  if (width >= md3Breakpoints.medium) return 'medium';
  return 'compact';
}

/**
 * Official Happy Health 24 color roles matching the approved reference sheet:
 * Trust Blue (#176B87), Aqua (#55B8B0), Cloud White (#F5F8FA),
 * Coral (#FF806F), Warm Amber (#F2B65D), Deep Slate (#263746).
 */
export const hh24Brand = {
  trustBlue: '#176B87',
  aqua: '#55B8B0',
  aquaSoft: '#E4F3F2',
  cloudWhite: '#F5F8FA',
  coral: '#FF806F',
  coralSoft: '#FFECE9',
  amber: '#F2B65D',
  amberSoft: '#FDF0DA',
  deepSlate: '#263746',
  slateMuted: '#5A6A79',
} as const;

const lightRoles = {
  primary: '#176B87', // Trust Blue
  onPrimary: '#FFFFFF',
  primaryContainer: '#DCEEF4',
  onPrimaryContainer: '#0C465A',
  secondary: '#55B8B0', // Aqua
  onSecondary: '#FFFFFF',
  secondaryContainer: '#E4F3F2',
  onSecondaryContainer: '#114A47',
  tertiary: '#FF806F', // Coral
  onTertiary: '#263746',
  tertiaryContainer: '#FFECE9',
  onTertiaryContainer: '#8E281B',
  error: '#C62828',
  onError: '#FFFFFF',
  errorContainer: '#FDECEC',
  onErrorContainer: '#7A1616',
  surface: '#F5F8FA', // Cloud White
  onSurface: '#263746', // Deep Slate
  onSurfaceVariant: '#5A6A79',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#F0F5F8',
  surfaceContainer: '#E8F0F4',
  surfaceContainerHigh: '#DFE9EE',
  surfaceContainerHighest: '#D5E2E8',
  outline: '#8EA1AF',
  outlineVariant: '#DCE5EC',
  inverseSurface: '#263746',
  inverseOnSurface: '#F5F8FA',
  inversePrimary: '#7AC8DF',
};

const darkRoles: typeof lightRoles = {
  primary: '#6EC3DE',
  onPrimary: '#053242',
  primaryContainer: '#114C61',
  onPrimaryContainer: '#D7EDF4',
  secondary: '#5EC4BC',
  onSecondary: '#073633',
  secondaryContainer: '#163A3B',
  onSecondaryContainer: '#C8ECE9',
  tertiary: '#FF9A8C',
  onTertiary: '#4B110A',
  tertiaryContainer: '#5C221B',
  onTertiaryContainer: '#FFDAD5',
  error: '#FF9088',
  onError: '#5A0E0E',
  errorContainer: '#4E1B1B',
  onErrorContainer: '#FFDAD6',
  surface: '#0D161C',
  onSurface: '#E8EEF3',
  onSurfaceVariant: '#A3B2BF',
  surfaceContainerLowest: '#132028',
  surfaceContainerLow: '#16252E',
  surfaceContainer: '#1B2D38',
  surfaceContainerHigh: '#223642',
  surfaceContainerHighest: '#2A404D',
  outline: '#617587',
  outlineVariant: '#293B47',
  inverseSurface: '#E8EEF3',
  inverseOnSurface: '#18242C',
  inversePrimary: '#176B87',
};

/** Live MD3 color roles Proxy — always follows light/dark mode automatically. */
export const md3: typeof lightRoles = new Proxy(lightRoles, {
  get: (_, name) => (isDark() ? darkRoles : lightRoles)[name as keyof typeof lightRoles],
});

/** MD3 component elevation helper: modern CSS boxShadow string syntax (per Vercel RN ui-styling). */
export const md3Elevation = {
  level0: {},
  level1: {
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.12), 0 1px 2px rgba(0, 0, 0, 0.08)',
  },
  level2: {
    boxShadow: '0 2px 6px rgba(0, 0, 0, 0.14), 0 1px 2px rgba(0, 0, 0, 0.10)',
  },
} as const;
