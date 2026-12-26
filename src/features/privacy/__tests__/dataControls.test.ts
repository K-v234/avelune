import type { SQLiteDatabase } from 'expo-sqlite';
import { deleteAllPersonalData } from '../dataControls';

describe('delete all personal data', () => {
  it('clears every user-content table inside one transaction without dropping the schema', async () => {
    const calls: string[] = [];
    const db = {
      execAsync: async (sql: string) => { calls.push(sql); },
      withTransactionAsync: async (task: () => Promise<void>) => { calls.push('BEGIN'); await task(); calls.push('COMMIT'); },
      runAsync: async (sql: string) => { calls.push(sql); return { changes: 1 }; },
    } as unknown as SQLiteDatabase;
    await deleteAllPersonalData(db);
    expect(calls[0]).toBe('PRAGMA secure_delete = ON;');
    expect(calls[1]).toBe('BEGIN');
    expect(calls.at(-2)).toBe('COMMIT');
    expect(calls.at(-1)).toBe('PRAGMA wal_checkpoint(TRUNCATE);');
    expect(calls.slice(2, -2)).toEqual([
      'DELETE FROM mood_checkins',
      'DELETE FROM symptom_entries',
      'DELETE FROM period_days',
      'DELETE FROM meal_entries',
      'DELETE FROM daily_wellness',
      'DELETE FROM doctor_visit_notes',
      'DELETE FROM knowledge_entries',
      'DELETE FROM cycles',
      'DELETE FROM profile',
      'DELETE FROM app_settings',
    ]);
    expect(calls.some(sql => sql.includes('DROP TABLE'))).toBe(false);
  });
});
