import type { SQLiteDatabase } from 'expo-sqlite';
import { withSerializedTransaction } from '@/database/transactions';

const PERSONAL_DATA_TABLES = [
  'sleep_logs', 'activity_logs', 'water_logs', 'journal_entries', 'mood_checkins', 'symptom_entries', 'period_days', 'meal_entries', 'daily_wellness',
  'doctor_visit_notes', 'knowledge_entries', 'cycles', 'profile', 'app_settings',
] as const;

/** Clears every user-entered record, verifies the tables are empty, and truncates the WAL. */
export async function deleteAllPersonalData(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA secure_delete = ON;');
  await withSerializedTransaction(db, async () => {
    for (const table of PERSONAL_DATA_TABLES) {
      await db.runAsync('DELETE FROM "' + table + '";');
    }
    const remaining = await db.getFirstAsync<{ remaining: number }>(
      'SELECT ' + PERSONAL_DATA_TABLES.map(table => '(SELECT COUNT(*) FROM "' + table + '")').join(' + ') + ' AS remaining',
    );
    if (!remaining || remaining.remaining !== 0) {
      throw new Error('Avelune could not verify that all personal records were deleted. The transaction was rolled back.');
    }
  });
  const checkpoint = await db.getFirstAsync<{ busy: number }>('PRAGMA wal_checkpoint(TRUNCATE);');
  if (checkpoint && checkpoint.busy !== 0) {
    throw new Error('Personal records were deleted, but the encrypted database journal could not be fully checkpointed. Keep Avelune installed and retry deletion.');
  }
}
