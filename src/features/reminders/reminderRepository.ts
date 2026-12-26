import type { SQLiteDatabase } from 'expo-sqlite';
import { withDatabaseLock } from '@/database/transactions';
import { DEFAULT_REMINDERS, validateReminderConfig, type ReminderConfig } from './reminderConfig';
const SETTINGS_KEY = 'daily_reminders_v1';

export interface ReminderConfigState {
  config: ReminderConfig[];
  recoveredFromInvalidData: boolean;
}

/** Returns defaults only when no preference exists; malformed saved data is surfaced to the UI. */
export async function getReminderConfigState(db: SQLiteDatabase): Promise<ReminderConfigState> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', SETTINGS_KEY);
  if (!row) return { config: DEFAULT_REMINDERS.map(item => ({ ...item })), recoveredFromInvalidData: false };
  try {
    const parsed: unknown = JSON.parse(row.value);
    validateReminderConfig(parsed);
    return { config: parsed.map(item => ({ ...item })), recoveredFromInvalidData: false };
  } catch {
    return { config: DEFAULT_REMINDERS.map(item => ({ ...item })), recoveredFromInvalidData: true };
  }
}

export async function getReminderConfig(db: SQLiteDatabase): Promise<ReminderConfig[]> {
  return (await getReminderConfigState(db)).config;
}

export async function saveReminderConfig(db: SQLiteDatabase, config: ReminderConfig[]): Promise<void> {
  validateReminderConfig(config);
  await withDatabaseLock(db, () => db.runAsync((
    'INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
    SETTINGS_KEY, JSON.stringify(config), new Date().toISOString(),
  ));
}
