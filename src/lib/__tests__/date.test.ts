import { addDays, daysBetween, parseLocalDate } from '../date';

describe('local date helpers', () => {
  it('validates real calendar dates', () => {
    expect(() => parseLocalDate('2026-02-29')).toThrow();
    expect(() => parseLocalDate('2024-02-29')).not.toThrow();
  });
  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  });
  it('calculates elapsed calendar days without DST drift', () => {
    expect(daysBetween('2026-03-07', '2026-03-10')).toBe(3);
    expect(daysBetween('2026-05-10', '2026-05-01')).toBe(-9);
  });
  it('rejects fractional offsets', () => {
    expect(() => addDays('2026-01-01', 1.5)).toThrow();
  });
});
