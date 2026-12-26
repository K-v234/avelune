import { averageCycleLength, estimateNextPeriod, type CycleRecord } from '../cycleRepository';

function cycle(id: number, start_date: string, end_date: string | null = '2026-01-05'): CycleRecord {
  return { id, start_date, end_date, created_at: start_date, updated_at: start_date };
}

describe('cycle calculations', () => {
  it('averages plausible intervals between period start dates', () => {
    const records = [
      cycle(1, '2026-01-01'),
      cycle(2, '2026-01-29'),
      cycle(3, '2026-02-26'),
    ];
    expect(averageCycleLength(records)).toBe(28);
  });

  it('ignores implausible intervals rather than distorting the average', () => {
    const records = [
      cycle(1, '2026-01-01'),
      cycle(2, '2026-01-08'),
      cycle(3, '2026-02-05'),
    ];
    expect(averageCycleLength(records)).toBe(28);
  });

  it('uses the median so one unusual interval does not dominate the estimate', () => {
    const records = [
      cycle(1, '2026-01-01'),
      cycle(2, '2026-01-29'),
      cycle(3, '2026-02-26'),
      cycle(4, '2026-04-05'),
    ];
    expect(averageCycleLength(records)).toBe(28);
    expect(estimateNextPeriod(records)?.cycleLength).toBe(28);
  });

  it('does not estimate until there are at least two period starts', () => {
    expect(estimateNextPeriod([cycle(1, '2026-01-01')])).toBeNull();
  });

  it('returns a history-based estimate and sample count', () => {
    const result = estimateNextPeriod([
      cycle(1, '2026-01-01'),
      cycle(2, '2026-01-29'),
      cycle(3, '2026-02-26'),
    ]);
    expect(result).toEqual({ date: '2026-03-26', cycleLength: 28, basedOn: 2 });
  });
});
