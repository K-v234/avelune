import { accents, palettes } from '../theme';

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const variants = Object.entries(accents).flatMap(([accent, themes]) => (['dark', 'light'] as const)
  .map(name => [`${name} ${accent}`, { ...palettes[name], ...themes[name] }] as const));

describe.each(variants)('%s theme contrast', (_name, c) => {
  it.each(['ink', 'inkSoft', 'muted', 'plum', 'blush'] as const)('%s text is readable', key => {
    for (const back of [c.background, c.surface]) expect(ratio(c[key], back)).toBeGreaterThanOrEqual(4.5);
  });
  it('button labels are readable', () => {
    expect(ratio('#FFFFFF', c.plumDark)).toBeGreaterThanOrEqual(4.5);
  });
});
