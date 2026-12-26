import type { SQLiteDatabase } from 'expo-sqlite';
/** Removes all user-entered content while retaining the database schema and encryption key. */
export async function deleteAllPersonalData(db: SQLiteDatabase): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM period_days');
    await db.runAsync('DELETE FROM cycles');
    await db.runAsync('DELETE FROM daily_wellness');
    await db.runAsync('DELETE FROM meal_entries');
    await db.runAsync('DELETE FROM profile');
    await db.runAsync('DELETE FROM app_settings');
  });
}
