import type { SQLiteDatabase } from 'expo-sqlite';
import { withDatabaseLock } from '@/database/transactions';

export type FlagKey = 'app_lock' | 'period_alert';

export async function getFlag(db: SQLiteDatabase, key: FlagKey): Promise<boolean> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', key);
  return row?.value === 'enabled';
}

export async function setFlag(db: SQLiteDatabase, key: FlagKey, enabled: boolean): Promise<void> {
  await withDatabaseLock(db, async () => {
    await db.runAsync(
      'INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
      key, enabled ? 'enabled' : 'disabled', new Date().toISOString(),
    );
  });
}
