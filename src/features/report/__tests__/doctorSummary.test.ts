import { DEFAULT_CATEGORIES, summaryHtml } from '../doctorSummary';

describe('doctor summary', () => {
  it('leaves private categories out by default', () => {
    expect(DEFAULT_CATEGORIES).toEqual(['periods', 'symptoms']);
  });
  it('escapes recorded text before printing', () => {
    const html = summaryHtml([{ title: 'Symptoms', lines: ['<img src=x> & "ouch"'] }], '2026-01-01', '2026-01-31');
    expect(html).not.toContain('<img');
    expect(html).toContain('&#60;img');
  });
});
