import type { SQLiteDatabase } from 'expo-sqlite';
import { DEFAULT_REMINDERS, validateReminderConfig, type ReminderConfig } from './reminderConfig';
const SETTINGS_KEY = 'daily_reminders_v1';
export async function getReminderConfig(db: SQLiteDatabase): Promise<ReminderConfig[]> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', SETTINGS_KEY);
  if (!row) return DEFAULT_REMINDERS.map(item => ({ ...item }));
  try {
    const parsed = JSON.parse(row.value) as ReminderConfig[];
    validateReminderConfig(parsed);
    return parsed.map(item => ({ ...item }));
  } catch {
    return DEFAULT_REMINDERS.map(item => ({ ...item }));
  }
}
export async function saveReminderConfig(db: SQLiteDatabase, config: ReminderConfig[]): Promise<void> {
  validateReminderConfig(config);
  await db.runAsync(
    'INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
    SETTINGS_KEY, JSON.stringify(config), new Date().toISOString(),
  );
}
