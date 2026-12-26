import type { SQLiteDatabase } from 'expo-sqlite';
import { deleteAllPersonalData } from '../dataControls';
describe('delete all personal data', () => {
  it('clears user tables inside one transaction without dropping the schema', async () => {
    const calls: string[] = [];
    const db = {
      withTransactionAsync: async (task: () => Promise<void>) => { calls.push('BEGIN'); await task(); calls.push('COMMIT'); },
      runAsync: async (sql: string) => { calls.push(sql); return { changes: 1 }; },
    } as unknown as SQLiteDatabase;
    await deleteAllPersonalData(db);
    expect(calls[0]).toBe('BEGIN');
    expect(calls.at(-1)).toBe('COMMIT');
    expect(calls.slice(1, -1)).toEqual([
      'DELETE FROM period_days', 'DELETE FROM cycles', 'DELETE FROM daily_wellness',
      'DELETE FROM meal_entries', 'DELETE FROM profile', 'DELETE FROM app_settings',
    ]);
    expect(calls.some(sql => sql.includes('DROP TABLE'))).toBe(false);
  });
});
