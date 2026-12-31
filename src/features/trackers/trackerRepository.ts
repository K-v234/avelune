import type { SQLiteDatabase } from 'expo-sqlite';
import { withSerializedTransaction } from '@/database/transactions';
import { parseLocalDate, toLocalDate } from '@/lib/date';
import { addWater } from '@/features/wellness/wellnessRepository';

export interface SleepLog { date: string; start_time: string; end_time: string; quality: number | null; note: string | null }
export interface ActivityLog { id: number; date: string; type: string; minutes: number; intensity: string; note: string | null }
export interface WaterLog { id: number; date: string; amount_ml: number; created_at: string }
export const INTENSITIES = ['gentle', 'moderate', 'vigorous'] as const;

const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;
export function parseTime(value: string): string {
  const match = TIME.exec(value.trim());
  if (!match) throw new Error('Enter times as HH:MM on a 24-hour clock, like 22:30.');
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

/** An end earlier than the start means sleep crossed midnight. */
export function sleepMinutes(start: string, end: string): number {
  const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
  const length = (minutes(parseTime(end)) - minutes(parseTime(start)) + 1440) % 1440;
  if (!length) throw new Error('Sleep start and wake time cannot be the same.');
  return length;
}

function assertDay(date: string) {
  parseLocalDate(date);
  if (date > toLocalDate(new Date())) throw new Error('Entries cannot be dated in the future.');
}
const cleanNote = (value?: string | null) => {
  const note = value?.trim() || null;
  if (note && note.length > 500) throw new Error('Notes must be 500 characters or fewer.');
  return note;
};

export const listSleepQuality = (db: SQLiteDatabase) =>
  db.getAllAsync<{ date: string; value: number }>('SELECT date, quality AS value FROM sleep_logs WHERE quality IS NOT NULL');

export async function updateWater(db: SQLiteDatabase, id: number, amountMl: number): Promise<void> {
  if (!Number.isInteger(amountMl) || amountMl < 1 || amountMl > 3000) throw new Error('Enter an amount from 1 to 3000 ml.');
  await withSerializedTransaction(db, async () => {
    const old = await db.getFirstAsync<WaterLog>('SELECT * FROM water_logs WHERE id = ?', id);
    if (!old) throw new Error('That entry no longer exists.');
    await db.runAsync('UPDATE water_logs SET amount_ml = ? WHERE id = ?', amountMl, id);
    await db.runAsync('UPDATE daily_wellness SET water_ml = MAX(0, water_ml + ?), updated_at = ? WHERE date = ?', amountMl - old.amount_ml, new Date().toISOString(), old.date);
  });
}

export const getSleep = async (db: SQLiteDatabase, date: string) =>
  (await db.getFirstAsync<SleepLog>('SELECT * FROM sleep_logs WHERE date = ?', date)) ?? null;

/** Keeps the day's sleep total in step, so Today and Insights stay correct. */
async function setDailyTotal(db: SQLiteDatabase, date: string, column: 'sleep_minutes' | 'activity_minutes', expression: string, value: number | null) {
  const now = new Date().toISOString();
  await db.runAsync('INSERT OR IGNORE INTO daily_wellness (date, water_ml, created_at, updated_at) VALUES (?, 0, ?, ?)', date, now, now);
  await db.runAsync(`UPDATE daily_wellness SET ${column} = ${expression}, updated_at = ? WHERE date = ?`, value, now, date);
}

export async function saveSleep(db: SQLiteDatabase, input: { date: string; start: string; end: string; quality?: number | null; note?: string | null }): Promise<void> {
  assertDay(input.date);
  const start = parseTime(input.start);
  const end = parseTime(input.end);
  const length = sleepMinutes(start, end);
  const quality = input.quality ?? null;
  if (quality !== null && (!Number.isInteger(quality) || quality < 1 || quality > 5)) throw new Error('Sleep quality must be from 1 to 5.');
  const note = cleanNote(input.note);
  await withSerializedTransaction(db, async () => {
    await db.runAsync(`INSERT INTO sleep_logs (date, start_time, end_time, quality, note) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(date) DO UPDATE SET start_time = excluded.start_time, end_time = excluded.end_time, quality = excluded.quality, note = excluded.note`,
      input.date, start, end, quality, note);
    await setDailyTotal(db, input.date, 'sleep_minutes', '?', length);
  });
}

export async function deleteSleep(db: SQLiteDatabase, date: string): Promise<void> {
  await withSerializedTransaction(db, async () => {
    await db.runAsync('DELETE FROM sleep_logs WHERE date = ?', date);
    await setDailyTotal(db, date, 'sleep_minutes', '?', null);
  });
}

export const listActivity = (db: SQLiteDatabase, date: string) =>
  db.getAllAsync<ActivityLog>('SELECT * FROM activity_logs WHERE date = ? ORDER BY id DESC', date);

export async function saveActivity(db: SQLiteDatabase, input: { id?: number; date: string; type: string; minutes: number; intensity: string; note?: string | null }): Promise<void> {
  assertDay(input.date);
  const type = input.type.trim();
  if (!type || type.length > 60) throw new Error('Name the activity in 60 characters or fewer.');
  if (!Number.isInteger(input.minutes) || input.minutes < 1 || input.minutes > 1440) throw new Error('Duration must be between 1 and 1,440 minutes.');
  if (!(INTENSITIES as readonly string[]).includes(input.intensity)) throw new Error('Choose an intensity.');
  const note = cleanNote(input.note);
  await withSerializedTransaction(db, async () => {
    let change = input.minutes;
    if (input.id) {
      const old = await db.getFirstAsync<ActivityLog>('SELECT * FROM activity_logs WHERE id = ?', input.id);
      if (!old) throw new Error('That activity no longer exists.');
      change -= old.minutes;
      await db.runAsync('UPDATE activity_logs SET type = ?, minutes = ?, intensity = ?, note = ? WHERE id = ?', type, input.minutes, input.intensity, note, input.id);
    } else {
      await db.runAsync('INSERT INTO activity_logs (date, type, minutes, intensity, note) VALUES (?, ?, ?, ?, ?)', input.date, type, input.minutes, input.intensity, note);
    }
    await setDailyTotal(db, input.date, 'activity_minutes', 'MIN(1440, MAX(0, COALESCE(activity_minutes, 0) + ?))', change);
  });
}

export async function deleteActivity(db: SQLiteDatabase, id: number): Promise<void> {
  await withSerializedTransaction(db, async () => {
    const old = await db.getFirstAsync<ActivityLog>('SELECT * FROM activity_logs WHERE id = ?', id);
    if (!old) return;
    await db.runAsync('DELETE FROM activity_logs WHERE id = ?', id);
    await setDailyTotal(db, old.date, 'activity_minutes', 'MAX(0, COALESCE(activity_minutes, 0) - ?)', old.minutes);
  });
}

export const listWater = (db: SQLiteDatabase, date: string) =>
  db.getAllAsync<WaterLog>('SELECT * FROM water_logs WHERE date = ? ORDER BY id DESC', date);
export { addWater };

export async function deleteWater(db: SQLiteDatabase, id: number): Promise<void> {
  await withSerializedTransaction(db, async () => {
    const old = await db.getFirstAsync<WaterLog>('SELECT * FROM water_logs WHERE id = ?', id);
    if (!old) return;
    await db.runAsync('DELETE FROM water_logs WHERE id = ?', id);
    await db.runAsync('UPDATE daily_wellness SET water_ml = MAX(0, water_ml - ?), updated_at = ? WHERE date = ?', old.amount_ml, new Date().toISOString(), old.date);
  });
}

export async function getWaterGoal(db: SQLiteDatabase): Promise<number | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', 'water_goal_ml');
  const goal = Number(row?.value);
  return Number.isInteger(goal) && goal > 0 ? goal : null;
}
export async function saveWaterGoal(db: SQLiteDatabase, goal: number | null): Promise<void> {
  if (goal !== null && (!Number.isInteger(goal) || goal < 250 || goal > 10000)) throw new Error('Choose a goal from 250 to 10,000 ml, or leave it empty.');
  await withSerializedTransaction(db, () => db.runAsync(
    'INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
    'water_goal_ml', goal === null ? '' : String(goal), new Date().toISOString()));
}
