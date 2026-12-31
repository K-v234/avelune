import { buildSummary, DEFAULT_CATEGORIES, summaryHtml } from '../doctorSummary';

describe('doctor summary', () => {
  it('builds from the chosen date range', async () => {
    const getAllAsync = jest.fn(async (sql: string) => sql.includes('symptom_entries') ? [{ date: '2026-01-05', symptom: 'cramps', severity: 3, note: 'private' }] : []);
    const sections = await buildSummary({ getAllAsync } as never, '2025-01-01', '2026-01-31', DEFAULT_CATEGORIES);
    expect(sections[1].lines).toEqual(['2026-01-05: Cramps 3/10']);
    expect(getAllAsync).toHaveBeenCalledWith(expect.stringContaining('BETWEEN'), '2025-01-01', '2026-01-31');
  });
  it('leaves private categories out by default', () => {
    expect(DEFAULT_CATEGORIES).toEqual(['periods', 'symptoms']);
  });
  it('escapes recorded text before printing', () => {
    const html = summaryHtml([{ title: 'Symptoms', lines: ['<img src=x> & "ouch"'] }], '2026-01-01', '2026-01-31');
    expect(html).not.toContain('<img');
    expect(html).toContain('&#60;img');
  });
});
