export type ThemeName = 'dark' | 'light';
export type ThemeMode = ThemeName | 'system';

/** `surface` stays solid for inputs and dialogs; `glass` is for cards over the aurora. */
const dark = {
  background: '#090713', surface: '#171128', glass: '#FFFFFF12', glassBorder: '#FFFFFF24', hero: '#B99AFF1F',
  ink: '#F8F4FF', inkSoft: '#D5CDEA', muted: '#AAA0BF', plum: '#B99AFF', plumDark: '#6E4FE0', lilac: '#2A2148',
  blush: '#FF91BD', sage: '#14302E', line: '#2D2648', teal: '#75E1D0', amber: '#FFC46B', onAccent: '#1A1030',
};
const light: typeof dark = {
  background: '#F8F5FC', surface: '#FFFFFF', glass: '#FFFFFFC7', glassBorder: '#6E4FE026', hero: '#FFFFFFF0',
  ink: '#271A45', inkSoft: '#463966', muted: '#685D84', plum: '#6943D0', plumDark: '#6943D0', lilac: '#EDE6FB',
  blush: '#B82F65', sage: '#DDF3EF', line: '#E3DBF2', teal: '#0B7464', amber: '#8F5600', onAccent: '#FFFFFF',
};
export const palettes = { dark, light };

export type Accent = 'lavender' | 'rose' | 'teal';
export const accents: Record<Accent, Record<ThemeName, Partial<typeof dark>>> = {
  lavender: { dark: {}, light: {} },
  rose: { dark: { plum: '#FF91BD', plumDark: '#B82F65', lilac: '#3A1F30' }, light: { plum: '#B82F65', plumDark: '#B82F65', lilac: '#FBE6EF' } },
  teal: { dark: { plum: '#75E1D0', plumDark: '#0B7464', lilac: '#14302E' }, light: { plum: '#0B7464', plumDark: '#0B7464', lilac: '#DDF3EF' } },
};

/** The live palette. Screens read it while rendering; `applyTheme` swaps it before a remount. */
export const colors = { ...dark };
export function applyTheme(name: ThemeName, accent: Accent = 'lavender'): void {
  Object.assign(colors, palettes[name], accents[accent][name]);
}
export const spacing = { xs: 4, sm: 8, md: 12, lg: 20, xl: 28, xxl: 36 };
export const radius = { control: 16, card: 26, pill: 30 };
export const headingFont = 'DMSerifDisplay_400Regular';
