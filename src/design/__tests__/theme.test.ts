import { palettes } from '@/constants/theme';

const channel = (hex: string, at: number) => {
  const value = parseInt(hex.slice(at, at + 2), 16) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
const contrast = (a: string, b: string) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};

describe.each(Object.entries(palettes))('%s theme', (_name, palette) => {
  it.each(['ink', 'inkSoft', 'muted', 'plum', 'blush', 'teal'] as const)('%s text is readable', key => {
    expect(contrast(palette[key], palette.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(palette[key], palette.surface)).toBeGreaterThanOrEqual(4.5);
  });
  it('keeps button and calendar text readable', () => {
    expect(contrast('#FFFFFF', palette.plumDark)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(palette.onAccent, palette.blush)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(palette.onAccent, palette.amber)).toBeGreaterThanOrEqual(4.5);
  });
});
