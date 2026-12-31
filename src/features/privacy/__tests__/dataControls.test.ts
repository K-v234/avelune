import type { SQLiteDatabase } from 'expo-sqlite';
import { deleteAllPersonalData } from '../dataControls';

function database(remaining = 0, busy = 0) {
  const calls: string[] = [];
  const db = {
    execAsync: async (sql: string) => { calls.push(sql); },
    withTransactionAsync: async (task: () => Promise<void>) => {
      calls.push('BEGIN');
      try { await task(); calls.push('COMMIT'); }
      catch (error) { calls.push('ROLLBACK'); throw error; }
    },
    runAsync: async (sql: string) => { calls.push(sql); return { changes: 1 }; },
    getFirstAsync: async (sql: string) => { calls.push(sql); if (sql.includes('wal_checkpoint')) return { busy }; return { remaining }; },
  } as unknown as SQLiteDatabase;
  return { db, calls };
}

describe('delete all personal data', () => {
  it('clears every user-content table in one exclusive transaction, verifies emptiness and truncates WAL', async () => {
    const { db, calls } = database();
    await deleteAllPersonalData(db);
    expect(calls[0]).toBe('PRAGMA secure_delete = ON;');
    expect(calls[1]).toBe('BEGIN');
    expect(calls.at(-3)).toContain(' AS remaining');
    expect(calls.at(-2)).toBe('COMMIT');
    expect(calls.at(-1)).toBe('PRAGMA wal_checkpoint(TRUNCATE);');
    expect(calls.filter(sql => sql.startsWith('DELETE FROM'))).toEqual([
      'DELETE FROM "sleep_logs";',
      'DELETE FROM "activity_logs";',
      'DELETE FROM "water_logs";',
      'DELETE FROM "journal_entries";',
      'DELETE FROM "mood_checkins";',
      'DELETE FROM "symptom_entries";',
      'DELETE FROM "period_days";',
      'DELETE FROM "meal_entries";',
      'DELETE FROM "daily_wellness";',
      'DELETE FROM "doctor_visit_notes";',
      'DELETE FROM "knowledge_entries";',
      'DELETE FROM "cycles";',
      'DELETE FROM "profile";',
      'DELETE FROM "app_settings";',
    ]);
    expect(calls.some(sql => sql.includes('DROP TABLE'))).toBe(false);
  });
  it('rolls back if any personal rows remain after deletion', async () => {
    const { db, calls } = database(2);
    await expect(deleteAllPersonalData(db)).rejects.toThrow('all personal records were deleted');
    expect(calls.at(-1)).toBe('ROLLBACK');
  });
  it('reports a busy WAL checkpoint instead of claiming deletion is fully complete', async () => {
    const { db } = database(0, 1);
    await expect(deleteAllPersonalData(db)).rejects.toThrow('could not be fully checkpointed');
  });
});
