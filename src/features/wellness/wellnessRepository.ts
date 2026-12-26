import type { SQLiteDatabase } from 'expo-sqlite';
import { parseLocalDate, toLocalDate } from '@/lib/date';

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
  parseLocalDate(date);
  if (date > toLocalDate(new Date())) throw new Error('Wellness entries cannot be dated in the future.');
  if (input.mood != null && !moods.includes(input.mood)) throw new Error('Choose a valid mood.');
  validateOptionalScore(input.energy, 'Energy');
  validateOptionalScore(input.stress, 'Stress');
  validateOptionalMinutes(input.sleepMinutes, 'Sleep');
  validateOptionalMinutes(input.activityMinutes, 'Activity');
  const waterMl = input.waterMl ?? 0;
  if (!Number.isInteger(waterMl) || waterMl < 0 || waterMl > 10000) throw new Error('Water must be between 0 and 10,000 ml.');
  const note = input.note?.trim() || null;
  if (note && note.length > 500) throw new Error('Notes must be 500 characters or fewer.');
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO daily_wellness (date, mood, energy, stress, water_ml, sleep_minutes, activity_minutes, note, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET
       mood = excluded.mood, energy = excluded.energy, stress = excluded.stress,
       water_ml = excluded.water_ml, sleep_minutes = excluded.sleep_minutes,
       activity_minutes = excluded.activity_minutes, note = excluded.note,
       updated_at = excluded.updated_at`,
    date, input.mood ?? null, input.energy ?? null, input.stress ?? null,
    waterMl, input.sleepMinutes ?? null, input.activityMinutes ?? null, note, now, now,
  );
}

export async function addWater(db: SQLiteDatabase, amountMl: number, date = toLocalDate(new Date())): Promise<number> {
  parseLocalDate(date);
  if (date > toLocalDate(new Date())) throw new Error('Water entries cannot be dated in the future.');
  if (!Number.isInteger(amountMl) || amountMl < 1 || amountMl > 3000) throw new Error('Water amount must be between 1 and 3,000 ml.');
  const existing = await getWellnessForDate(db, date);
  const total = (existing?.water_ml ?? 0) + amountMl;
  if (total > 10000) throw new Error('Daily water total cannot exceed 10,000 ml.');
  await saveWellness(db, { date, mood: existing?.mood, energy: existing?.energy, stress: existing?.stress, waterMl: total, sleepMinutes: existing?.sleep_minutes, activityMinutes: existing?.activity_minutes, note: existing?.note });
  return total;
}
