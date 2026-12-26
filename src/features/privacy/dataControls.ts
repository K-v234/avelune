import type { SQLiteDatabase } from 'expo-sqlite';

/** Clears every user-entered record while retaining the schema and device encryption key. */
export async function deleteAllPersonalData(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA secure_delete = ON;');
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM mood_checkins');
    await db.runAsync('DELETE FROM symptom_entries');
    await db.runAsync('DELETE FROM period_days');
    await db.runAsync('DELETE FROM meal_entries');
    await db.runAsync('DELETE FROM daily_wellness');
    await db.runAsync('DELETE FROM doctor_visit_notes');
    await db.runAsync('DELETE FROM knowledge_entries');
    await db.runAsync('DELETE FROM cycles');
    await db.runAsync('DELETE FROM profile');
    await db.runAsync('DELETE FROM app_settings');
  });
  await db.execAsync('PRAGMA wal_checkpoint(TRUNCATE);');
}
