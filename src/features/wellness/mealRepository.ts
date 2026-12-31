import type { SQLiteDatabase } from 'expo-sqlite';
import { withDatabaseLock } from '@/database/transactions';
import { parseLocalDate, toLocalDate } from '@/lib/date';
import { parseTime } from '@/features/trackers/trackerRepository';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export interface MealEntry {
  id: number;
  date: string;
  meal_type: MealType;
  description: string;
  created_at: string;
  updated_at: string;
  time?: string | null;
}

const mealTypes: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export async function listMealsForDate(db: SQLiteDatabase, date: string): Promise<MealEntry[]> {
  parseLocalDate(date);
  return db.getAllAsync<MealEntry>('SELECT * FROM meal_entries WHERE date = ? ORDER BY id DESC', date);
}

export async function addMeal(db: SQLiteDatabase, date: string, mealType: MealType, description: string, time?: string | null): Promise<void> {
  parseLocalDate(date);
  if (date > toLocalDate(new Date())) throw new Error('Meals cannot be dated in the future.');
  if (!mealTypes.includes(mealType)) throw new Error('Choose a valid meal type.');
  const clean = description.trim();
  if (!clean) throw new Error('Describe what you ate.');
  if (clean.length > 240) throw new Error('Meal descriptions must be 240 characters or fewer.');
  const at = time?.trim() ? parseTime(time) : null;
  const now = new Date().toISOString();
  await withDatabaseLock(db, () => db.runAsync('INSERT INTO meal_entries (date, meal_type, description, created_at, updated_at, time) VALUES (?, ?, ?, ?, ?, ?)', date, mealType, clean, now, now, at));
}

export async function updateMeal(db: SQLiteDatabase, id: number, mealType: MealType, description: string, time?: string | null): Promise<void> {
  const clean = description.trim();
  if (!clean || clean.length > 240) throw new Error('Describe the meal in 1 to 240 characters.');
  const at = time?.trim() ? parseTime(time) : null;
  await withDatabaseLock(db, () => db.runAsync(
    'UPDATE meal_entries SET meal_type = ?, description = ?, time = ?, updated_at = ? WHERE id = ?',
    mealType, clean, at, new Date().toISOString(), id));
}

export async function deleteMeal(db: SQLiteDatabase, id: number): Promise<void> {
  if (!Number.isInteger(id) || id < 1) throw new Error('Invalid meal entry.');
  await withDatabaseLock(db, () => db.runAsync('DELETE FROM meal_entries WHERE id = ?', id));
}

export async function listRecentMeals(db: SQLiteDatabase, limit = 12): Promise<MealEntry[]> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error('Meal history limit must be between 1 and 100.');
  return db.getAllAsync<MealEntry>('SELECT * FROM meal_entries ORDER BY date DESC, id DESC LIMIT ?', limit);
}
