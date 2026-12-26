import type { SQLiteDatabase } from 'expo-sqlite';
import { withDatabaseLock } from '@/database/transactions';
const SETTING_KEY = 'gentle_mode';
export async function getGentleMode(db: SQLiteDatabase): Promise<boolean> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', SETTING_KEY);
  return row?.value === 'enabled';
}
export async function saveGentleMode(db: SQLiteDatabase, enabled: boolean): Promise<void> {
  await withDatabaseLock(db, () => db.runAsync((`INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    SETTING_KEY, enabled ? 'enabled' : 'disabled', new Date().toISOString()));
}
