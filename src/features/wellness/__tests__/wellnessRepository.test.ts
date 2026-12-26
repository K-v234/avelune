import type { SQLiteDatabase } from 'expo-sqlite';
import { addWater, saveWellness, type DailyWellness } from '../wellnessRepository';

function database(existing: DailyWellness | null = null) {
  const runAsync = jest.fn().mockResolvedValue({ changes: 1, lastInsertRowId: 1 });
  const getFirstAsync = jest.fn().mockResolvedValue(existing);
  const withExclusiveTransactionAsync = jest.fn(async (task: (txn: any) => Promise<void>) => task({ runAsync, getFirstAsync }));
  return {
    db: { runAsync, getFirstAsync, withExclusiveTransactionAsync } as unknown as SQLiteDatabase,
    runAsync, getFirstAsync, withExclusiveTransactionAsync,
  };
}

describe('daily wellness repository', () => {
  it('rejects invalid energy and stress scores before writing', async () => {
    const { db, runAsync } = database();
    await expect(saveWellness(db, { date: '2026-01-01', energy: 6 })).rejects.toThrow('Energy must be a whole number from 1 to 5.');
    await expect(saveWellness(db, { date: '2026-01-01', stress: 0 })).rejects.toThrow('Stress must be a whole number from 1 to 5.');
    expect(runAsync).not.toHaveBeenCalled();
  });

  it('rejects invalid hydration and oversized notes', async () => {
    const { db, runAsync } = database();
    await expect(saveWellness(db, { date: '2026-01-01', waterMl: 10001 })).rejects.toThrow('Water must be between 0 and 10,000 ml.');
    await expect(saveWellness(db, { date: '2026-01-01', note: 'x'.repeat(501) })).rejects.toThrow('Notes must be 500 characters or fewer.');
    expect(runAsync).not.toHaveBeenCalled();
  });

  it('rejects future dates', async () => {
    const { db, runAsync } = database();
    await expect(saveWellness(db, { date: '2999-01-01', mood: 'good' })).rejects.toThrow('cannot be dated in the future');
    expect(runAsync).not.toHaveBeenCalled();
  });

  it('preserves other wellness fields when adding water inside an exclusive transaction', async () => {
    const existing: DailyWellness = {
      date: '2026-01-01', mood: 'good', energy: 4, stress: 2, water_ml: 500,
      sleep_minutes: 450, activity_minutes: 35, note: 'Walked today',
      created_at: '2026-01-01T08:00:00.000Z', updated_at: '2026-01-01T08:00:00.000Z',
    };
    const { db, runAsync, getFirstAsync, withExclusiveTransactionAsync } = database(existing);
    expect(await addWater(db, 250, '2026-01-01')).toBe(750);
    expect(withExclusiveTransactionAsync).toHaveBeenCalledTimes(1);
    expect(getFirstAsync).toHaveBeenCalledWith('SELECT * FROM daily_wellness WHERE date = ?', '2026-01-01');
    const args = runAsync.mock.calls[0];
    expect(args[1]).toBe('2026-01-01');
    expect(args[2]).toBe('good');
    expect(args[3]).toBe(4);
    expect(args[4]).toBe(2);
    expect(args[5]).toBe(750);
    expect(args[6]).toBe(450);
    expect(args[7]).toBe(35);
    expect(args[8]).toBe('Walked today');
  });

  it('rejects hydration totals above the daily cap without writing', async () => {
    const existing = { date: '2026-01-01', water_ml: 9900 } as DailyWellness;
    const { db, runAsync } = database(existing);
    await expect(addWater(db, 250, '2026-01-01')).rejects.toThrow('10,000 ml');
    expect(runAsync).not.toHaveBeenCalled();
  });
});
