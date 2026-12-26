import { averageCycleLength, endPeriod, estimateNextPeriod, type CycleRecord } from '../cycleRepository';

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


describe('ending a period', () => {
  function database(lastLoggedDate: string | null) {
    const getFirstAsync = jest.fn()
      .mockResolvedValueOnce(cycle(1, '2026-01-01', null))
      .mockResolvedValueOnce({ date: lastLoggedDate });
    const runAsync = jest.fn().mockResolvedValue({ changes: 1 });
    const db: any = { getFirstAsync, runAsync };
    db.withExclusiveTransactionAsync = jest.fn(async (task: (txn: any) => Promise<void>) => task(db));
    return { db, runAsync };
  }

  it('does not allow an end date before the last recorded period day', async () => {
    const { db, runAsync } = database('2026-01-06');
    await expect(endPeriod(db, 1, '2026-01-04')).rejects.toThrow(
      'End date cannot be before the last logged period day.',
    );
    expect(runAsync).not.toHaveBeenCalled();
  });

  it('ends a period when the date includes all recorded period days', async () => {
    const { db, runAsync } = database('2026-01-06');
    await expect(endPeriod(db, 1, '2026-01-06')).resolves.toBeUndefined();
    expect(runAsync).toHaveBeenCalledWith(
      'UPDATE cycles SET end_date = ?, updated_at = ? WHERE id = ? AND end_date IS NULL',
      '2026-01-06',
      expect.any(String),
      1,
    );
  });

  it('does not silently report success if the active cycle changed before update', async () => {
    const { db, runAsync } = database('2026-01-06');
    runAsync.mockResolvedValueOnce({ changes: 0 });
    await expect(endPeriod(db, 1, '2026-01-06')).rejects.toThrow(
      'This period changed before it could be ended. Refresh and try again.',
    );
  });
});
