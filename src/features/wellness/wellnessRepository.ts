import type { SQLiteDatabase } from 'expo-sqlite';
import { parseLocalDate, toLocalDate } from '@/lib/date';
import { withSerializedTransaction } from '@/database/transactions';

export type Mood = 'great' | 'good' | 'okay' | 'low' | 'difficult';

export interface DailyWellness {
  date: string;
  mood: Mood | null;
  energy: number | null;
  stress: number | null;
  water_ml: number;
  sleep_minutes: number | null;
  activity_minutes: number | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface WellnessInput {
  date?: string;
  mood?: Mood | null;
  energy?: number | null;
  stress?: number | null;
  waterMl?: number;
  sleepMinutes?: number | null;
  activityMinutes?: number | null;
  note?: string | null;
}

const moods: Mood[] = ['great', 'good', 'okay', 'low', 'difficult'];

function validateOptionalScore(value: number | null | undefined, label: string): void {
  if (value !== undefined && value !== null && (!Number.isInteger(value) || value < 1 || value > 5)) {
    throw new Error(label + ' must be a whole number from 1 to 5.');
  }
}

function validateOptionalMinutes(value: number | null | undefined, label: string): void {
  if (value !== undefined && value !== null && (!Number.isInteger(value) || value < 0 || value > 1440)) {
    throw new Error(label + ' must be between 0 and 1440 minutes.');
  }
}

function validateWater(value: number): void {
  if (!Number.isInteger(value) || value < 0 || value > 10000) {
    throw new Error('Water must be between 0 and 10,000 ml.');
  }
}

function validateDate(date: string, label: string): void {
  parseLocalDate(date);
  if (date > toLocalDate(new Date())) throw new Error(label + ' cannot be dated in the future.');
}

async function upsertWellness(
  db: Pick<SQLiteDatabase, 'runAsync'>,
  input: Required<Pick<WellnessInput, 'date' | 'waterMl'>> & Omit<WellnessInput, 'date' | 'waterMl'>,
): Promise<void> {
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO daily_wellness (date, mood, energy, stress, water_ml, sleep_minutes, activity_minutes, note, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET
       mood = excluded.mood, energy = excluded.energy, stress = excluded.stress,
       water_ml = excluded.water_ml, sleep_minutes = excluded.sleep_minutes,
       activity_minutes = excluded.activity_minutes, note = excluded.note,
       updated_at = excluded.updated_at`,
    input.date, input.mood ?? null, input.energy ?? null, input.stress ?? null,
    input.waterMl, input.sleepMinutes ?? null, input.activityMinutes ?? null,
    input.note ?? null, now, now,
  );
}

export async function getWellnessForDate(db: SQLiteDatabase, date = toLocalDate(new Date())): Promise<DailyWellness | null> {
  parseLocalDate(date);
  return (await db.getFirstAsync<DailyWellness>('SELECT * FROM daily_wellness WHERE date = ?', date)) ?? null;
}

export async function listWellness(db: SQLiteDatabase, limit = 30): Promise<DailyWellness[]> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 365) throw new Error('History limit must be between 1 and 365 days.');
  return db.getAllAsync<DailyWellness>('SELECT * FROM daily_wellness ORDER BY date DESC LIMIT ?', limit);
}

export async function saveWellness(db: SQLiteDatabase, input: WellnessInput): Promise<void> {
  const date = input.date ?? toLocalDate(new Date());
  validateDate(date, 'Wellness entries');
  if (input.mood != null && !moods.includes(input.mood)) throw new Error('Choose a valid mood.');
  validateOptionalScore(input.energy, 'Energy');
  validateOptionalScore(input.stress, 'Stress');
  validateOptionalMinutes(input.sleepMinutes, 'Sleep');
  validateOptionalMinutes(input.activityMinutes, 'Activity');
  const waterMl = input.waterMl ?? 0;
  validateWater(waterMl);
  const note = input.note?.trim() || null;
  if (note && note.length > 500) throw new Error('Notes must be 500 characters or fewer.');
  await withSerializedTransaction(db, () => upsertWellness(db, {
    ...input,
    date,
    waterMl,
    note,
  }));
}

/**
 * Add hydration using one exclusive SQLite transaction. Reading the previous total
 * and writing the new total must be atomic so rapid taps cannot lose increments.
 */
export async function addWater(db: SQLiteDatabase, amountMl: number, date = toLocalDate(new Date())): Promise<number> {
  validateDate(date, 'Water entries');
  if (!Number.isInteger(amountMl) || amountMl < 1 || amountMl > 3000) {
    throw new Error('Water amount must be between 1 and 3,000 ml.');
  }

  let total = 0;
  await withSerializedTransaction(db, async () => {
    const existing = await db.getFirstAsync<DailyWellness>(
      'SELECT * FROM daily_wellness WHERE date = ?',
      date,
    );
    total = (existing?.water_ml ?? 0) + amountMl;
    validateWater(total);
    await upsertWellness(db, {
      date,
      mood: existing?.mood,
      energy: existing?.energy,
      stress: existing?.stress,
      waterMl: total,
      sleepMinutes: existing?.sleep_minutes,
      activityMinutes: existing?.activity_minutes,
      note: existing?.note,
    });
    await db.runAsync('INSERT INTO water_logs (date, amount_ml, created_at) VALUES (?, ?, ?)', date, amountMl, new Date().toISOString());
  });
  return total;
}

/** Removes mood, scores, sleep, activity and note for one day. Water keeps its own log. */
export async function clearWellnessEntry(db: SQLiteDatabase, date: string): Promise<void> {
  parseLocalDate(date);
  await withSerializedTransaction(db, async () => {
    await db.runAsync('UPDATE daily_wellness SET mood = NULL, energy = NULL, stress = NULL, sleep_minutes = NULL, activity_minutes = NULL, note = NULL, updated_at = ? WHERE date = ?', new Date().toISOString(), date);
    await db.runAsync('DELETE FROM daily_wellness WHERE date = ? AND water_ml = 0', date);
  });
}
