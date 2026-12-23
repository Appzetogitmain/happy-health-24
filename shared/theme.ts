import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Happy Health 24 design tokens, taken from the approved design canvas
 * (docs/design/canvas-source/kit.py), recoloured to the client's palette on 22 Dec 2026.
 * Screens use these names, never raw hex.
 *
 * Fills and text are separate names: white text must stay readable on `primary`,
 * and `link` must stay readable on a dark page.
 */
const light = {
  // Fills that carry white text
  primary: '#176B87', // Trust Blue
  deep: '#176B87',
  green: '#0A7A43',
  red: '#C62828', // SOS and emergencies only
  white: '#FFFFFF',
  onDeep: '#D7EAF1',

  // Brand fills, never behind white text (too light for it)
  aqua: '#55B8B0', // highlights, small marks
  accent: '#FF806F', // Coral: offers and important calls to action, with `onAccent` text
  onAccent: '#263746',
  highlight: '#F2B65D', // Warm Amber: banners, rewards, times

  // Text and icons on a page
  ink: '#263746', // Deep Slate
  sub: '#5A6A79',
  link: '#176B87',
  good: '#0A7A43',
  bad: '#C62828',
  amber: '#8A5300',

  // Pages, cards and lines
  surface: '#FFFFFF',
  bg: '#F5F8FA', // Cloud White
  tint: '#E4F3F2',
  tintLine: '#A9DAD5',
  line: '#E1E8EE',
  field: '#A3B3C1',
  control: '#C6D2DB',
  greenTint: '#E3F4EA',
  amberTint: '#FDF0DA',
  redTint: '#FDECEC',
  accentTint: '#FFECE9',
};
export type Colors = typeof light;

const dark: Colors = {
  ...light,
  primary: '#1C7D9C',
  deep: '#145A72',
  onDeep: '#CFE5EE',
  aqua: '#5CC4BB',
  accent: '#FF8E7F',
  ink: '#E8EEF3',
  sub: '#A3B2BF',
  link: '#7FCBE3',
  good: '#63D193',
  bad: '#FF9088',
  amber: '#F4C36E',
  surface: '#16232B',
  bg: '#0D161C',
  tint: '#163A40',
  tintLine: '#285A60',
  line: '#263743',
  field: '#617587',
  control: '#3C4F5E',
  greenTint: '#113728',
  amberTint: '#3A2C14',
  redTint: '#431F1F',
  accentTint: '#40241F',
};
/** For people with weak sight: no grey text, strong edges. */
const strongLight: Partial<Colors> = {
  ink: '#000000',
  sub: '#1F2E3A',
  link: '#0D4A60',
  good: '#05522C',
  bad: '#970F0F',
  amber: '#5E3800',
  primary: '#0D4A60',
  deep: '#0D4A60',
  line: '#8496A6',
  control: '#4A5C6C',
  field: '#1F2E3A',
  tintLine: '#0D4A60',
};
const strongDark: Partial<Colors> = {
  ink: '#FFFFFF',
  sub: '#DCE6EC',
  link: '#A8E2F2',
  good: '#93EFB9',
  bad: '#FFBBB5',
  amber: '#FFDD9E',
  bg: '#000000',
  surface: '#0C151A',
  line: '#6A8090',
  control: '#93A6B4',
  field: '#C2D0DA',
};

type Look = { dark: boolean; contrast: boolean };
let look: Look = { dark: false, contrast: false };
let current: Colors = light;
export const lookKey = () => `${look.dark ? 'dark' : 'light'}${look.contrast ? '-strong' : ''}`;
/** Call before drawing. Everything below then answers with the new colours. */
export function setLook(next: Look) {
  look = next;
  current = { ...(next.dark ? dark : light), ...(next.contrast ? (next.dark ? strongDark : strongLight) : {}) };
  return lookKey();
}
export const isDark = () => look.dark;

/** Always the colours in use now. Do not copy one into a constant outside a component. */
export const colors: Colors = new Proxy(light, { get: (_, name) => current[name as keyof Colors] });

type Styles<T> = { [K in keyof T]: ViewStyle | TextStyle | ImageStyle };
/** StyleSheet.create that follows the theme: made once for each look, when first used. */
export function themed<T extends Styles<T>>(make: () => T): T {
  const made = new Map<string, T>();
  return new Proxy({} as T, {
    get: (_, name) => {
      const key = lookKey();
      let sheet = made.get(key);
      if (!sheet) {
        sheet = StyleSheet.create(make());
        made.set(key, sheet);
      }
      return sheet[name as keyof T];
    },
  });
}

/** One pale box colour per 3D service image. Pale in the dark theme too, so the images look the same. */
export const imageTint = {
  blue: '#EAF3FC',
  peach: '#FFF1E5',
  lavender: '#F2EDFB',
  rose: '#FDEDED',
  mint: '#E8F6EE',
  aqua: '#E6F5F5',
  butter: '#FFF6DC',
  grey: '#EEF2F6',
  sand: '#F8F2E6',
} as const;

/** Static Inter files. Indian scripts fall back to the phone's own Noto fonts. */
export const font = {
  400: 'Inter-Regular',
  500: 'Inter-Medium',
  600: 'Inter-SemiBold',
  700: 'Inter-Bold',
  800: 'Inter-ExtraBold',
} as const;
export type Weight = keyof typeof font;

export const space = { gutter: 16, section: 8 } as const;
export const radius = { sm: 8, md: 10, lg: 12, xl: 14 } as const;
export const size = { header: 54, tabBar: 58, button: 48, touch: 44 } as const;
