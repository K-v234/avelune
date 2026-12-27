import type { SQLiteDatabase } from 'expo-sqlite';
import { addPastPeriod, updatePeriod } from '../cycleRepository';

function database(existing: { start_date: string; end_date: string | null }[] = []) {
  const runAsync = jest.fn(async () => ({ changes: 1, lastInsertRowId: 9 }));
  const db = {
    runAsync,
    getAllAsync: async () => existing,
    withTransactionAsync: async (task: () => Promise<void>) => task(),
  } as unknown as SQLiteDatabase;
  return { db, runAsync };
}

describe('past periods', () => {
  const later = [{ start_date: '2026-03-01', end_date: '2026-03-05' }];
  it('accepts a period older than the latest one', async () => {
    const { db, runAsync } = database(later);
    await addPastPeriod(db, '2026-01-01', '2026-01-05');
    expect(runAsync).toHaveBeenCalledTimes(2);
  });
  it.each([
    ['overlap', '2026-03-04', '2026-03-08', 'overlap'],
    ['reversed', '2026-01-05', '2026-01-01', 'before the start'],
    ['too long', '2026-01-01', '2026-01-20', 'at most'],
    ['future', '2099-01-01', '2099-01-03', 'future'],
  ])('rejects %s dates without writing', async (_name, start, end, message) => {
    const { db, runAsync } = database(later);
    await expect(addPastPeriod(db, start, end)).rejects.toThrow(message);
    expect(runAsync).not.toHaveBeenCalled();
  });
  it('does not reopen an older period as active', async () => {
    const { db } = database(later);
    await expect(updatePeriod(db, 1, '2026-01-01', null)).rejects.toThrow();
  });
});
