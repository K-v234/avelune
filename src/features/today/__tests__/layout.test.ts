import { DEFAULT_LAYOUT, moveSection, normaliseLayout } from '../layout';
import { greeting, ritualFor } from '../daily';

describe('Today layout', () => {
  it('uses the default for missing or broken data', () => expect(normaliseLayout(null)).toEqual(DEFAULT_LAYOUT));
  it('drops unknown sections and keeps new ones', () => {
    const layout = normaliseLayout({ order: ['recent', 'gone', 'toString', 'recent'], hidden: ['cycle'] });
    expect(layout.order[0]).toBe('recent');
    expect([...layout.order].sort()).toEqual([...DEFAULT_LAYOUT.order].sort());
    expect(layout.hidden).toEqual(['cycle']);
  });
  it('moves a section and stops at the ends', () => {
    expect(moveSection(DEFAULT_LAYOUT, 'cycle', -1).order[0]).toBe('cycle');
    expect(moveSection(DEFAULT_LAYOUT, 'notes', -1)).toBe(DEFAULT_LAYOUT);
  });
  it('greets by time of day and rotates the ritual', () => {
    expect(greeting(8)).toBe('Good morning');
    expect(ritualFor('2027-01-01')).not.toBe(ritualFor('2027-01-02'));
  });
});
