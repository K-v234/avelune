import type { SQLiteDatabase } from 'expo-sqlite';
import { withDatabaseLock } from '@/database/transactions';
import { parseLocalDate, toLocalDate } from '@/lib/date';
import type { Mood } from './wellnessRepository';
export type CheckinSlot = 'morning' | 'afternoon' | 'evening' | 'night';
export const CHECKIN_SLOTS = [
  { value: 'morning', label: 'Morning', time: '8:00 AM' },
  { value: 'afternoon', label: 'Afternoon', time: '1:00 PM' },
  { value: 'evening', label: 'Evening', time: '6:00 PM' },
  { value: 'night', label: 'Night', time: '9:30 PM' },
] as const;
export function currentSlot(hour: number): CheckinSlot {
  return hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : hour < 21 ? 'evening' : 'night';
}
const moods: Mood[] = ['great', 'good', 'okay', 'low', 'difficult'];
export interface MoodCheckin { id: number; date: string; slot: CheckinSlot; mood: Mood; energy: number | null; stress: number | null; note: string | null; created_at: string; updated_at: string; intensity?: number | null; }
function validateScore(value: number | null | undefined, field: string): void {
  if (value != null && (!Number.isInteger(value) || value < 1 || value > 5)) throw new Error(field + ' must be a whole number from 1 to 5.');
}
export async function listMoodCheckinsForDate(db: SQLiteDatabase, date: string): Promise<MoodCheckin[]> {
  parseLocalDate(date);
  return db.getAllAsync<MoodCheckin>("SELECT * FROM mood_checkins WHERE date = ? ORDER BY CASE slot WHEN 'morning' THEN 1 WHEN 'afternoon' THEN 2 WHEN 'evening' THEN 3 ELSE 4 END", date);
}
export async function listRecentMoodCheckins(db: SQLiteDatabase, limit = 120): Promise<MoodCheckin[]> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 1500) throw new Error('Mood history limit must be between 1 and 1,500.');
  return db.getAllAsync<MoodCheckin>('SELECT * FROM mood_checkins ORDER BY date DESC, id DESC LIMIT ?', limit);
}
export async function saveMoodCheckin(db: SQLiteDatabase, input: { date: string; slot: CheckinSlot; mood: Mood; energy?: number | null; stress?: number | null; note?: string | null; intensity?: number | null }): Promise<void> {
  parseLocalDate(input.date);
  if (input.date > toLocalDate(new Date())) throw new Error('Mood check-ins cannot be recorded for a future date.');
  if (!CHECKIN_SLOTS.some(slot => slot.value === input.slot)) throw new Error('Choose one of the four daily check-in times.');
  if (!moods.includes(input.mood)) throw new Error('Choose a valid mood.');
  validateScore(input.energy, 'Energy'); validateScore(input.stress, 'Stress'); validateScore(input.intensity, 'Intensity');
  const note = input.note?.trim() || null;
  if (note && note.length > 500) throw new Error('Check-in notes must be 500 characters or fewer.');
  const now = new Date().toISOString();
  await withDatabaseLock(db, () => db.runAsync(`INSERT INTO mood_checkins (date, slot, mood, energy, stress, note, created_at, updated_at, intensity)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(date, slot) DO UPDATE SET mood = excluded.mood, energy = excluded.energy,
    stress = excluded.stress, note = excluded.note, updated_at = excluded.updated_at, intensity = excluded.intensity`,
    input.date, input.slot, input.mood, input.energy ?? null, input.stress ?? null, note, now, now, input.intensity ?? null));
}
export async function deleteMoodCheckin(db: SQLiteDatabase, id: number): Promise<void> {
  if (!Number.isInteger(id) || id < 1) throw new Error('Invalid mood check-in.');
  await withDatabaseLock(db, () => db.runAsync('DELETE FROM mood_checkins WHERE id = ?', id));
}
