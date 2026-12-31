import { cycleHistory, cycleStats } from '../analysis';

const cycle = (id: number, start: string, end: string | null) => ({ id, start_date: start, end_date: end, created_at: '', updated_at: '' });

describe('cycle history', () => {
  const rows = cycleHistory([cycle(1, '2026-01-01', '2026-01-05'), cycle(2, '2026-01-29', '2026-02-01'), cycle(3, '2026-05-01', null), cycle(4, '2026-05-31', null)]);
  it('lists newest first with lengths', () => {
    expect(rows.map(row => row.id)).toEqual([4, 3, 2, 1]);
    expect(rows[3]).toMatchObject({ cycleDays: 28, periodDays: 5, note: null });
  });
  it('flags missing information', () => {
    expect(rows[0].note).toBe('End date not recorded');
    expect(rows[2].note).toMatch('may be missing');
  });
  it('averages only believable cycles', () => {
    expect(cycleStats(rows)).toMatchObject({ averageCycle: 29, shortest: 28, longest: 30, measuredCycles: 2, endedPeriods: 2, averagePeriod: 4.5 });
  });
  it('gives no average from a single cycle', () => {
    expect(cycleStats(cycleHistory([cycle(1, '2026-01-01', null)])).averageCycle).toBeNull();
  });
});
