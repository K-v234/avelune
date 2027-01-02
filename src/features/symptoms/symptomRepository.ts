import type { SQLiteDatabase } from 'expo-sqlite';
import { withDatabaseLock } from '@/database/transactions';
import { parseLocalDate, toLocalDate } from '@/lib/date';

export const SYMPTOMS = [
  'cramps', 'headache', 'bloating', 'breast_tenderness', 'fatigue',
  'back_pain', 'nausea', 'acne', 'cravings', 'mood_changes', 'hair_fall', 'dry_skin', 'other',
] as const;

export type Symptom = typeof SYMPTOMS[number];

export const SYMPTOM_LABELS: Record<Symptom, string> = {
  cramps: 'Cramps',
  headache: 'Headache',
  bloating: 'Bloating',
  breast_tenderness: 'Breast tenderness',
  fatigue: 'Fatigue',
  back_pain: 'Back pain',
  nausea: 'Nausea',
  acne: 'Acne', hair_fall: 'Hair fall', dry_skin: 'Dry skin',
  cravings: 'Cravings',
  mood_changes: 'Mood changes',
  other: 'Other',
};

export interface SymptomEntry {
  id: number;
  date: string;
  symptom: Symptom;
  severity: number;
  note: string | null;
  location?: string | null;
  duration_minutes?: number | null;
  created_at: string;
  updated_at: string;
}

export async function listSymptomsForDate(db: SQLiteDatabase, date: string): Promise<SymptomEntry[]> {
  parseLocalDate(date);
  return db.getAllAsync<SymptomEntry>(
    'SELECT * FROM symptom_entries WHERE date = ? ORDER BY id ASC',
    date,
  );
}

export async function listRecentSymptoms(db: SQLiteDatabase, limit = 30): Promise<SymptomEntry[]> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 365) throw new Error('Symptom history limit must be between 1 and 365.');
  return db.getAllAsync<SymptomEntry>('SELECT * FROM symptom_entries ORDER BY date DESC, id DESC LIMIT ?', limit);
}

export async function saveSymptom(
  db: SQLiteDatabase,
  input: { date: string; symptom: Symptom; severity: number; note?: string | null; location?: string | null; durationMinutes?: number | null },
): Promise<void> {
  parseLocalDate(input.date);
  if (input.date > toLocalDate(new Date())) throw new Error('Symptoms cannot be recorded for a future date.');
  if (!SYMPTOMS.includes(input.symptom)) throw new Error('Choose a valid symptom.');
  if (!Number.isInteger(input.severity) || input.severity < 1 || input.severity > 10) throw new Error('Severity must be from 1 to 10.');
  const note = input.note?.trim() || null;
  if (note && note.length > 500) throw new Error('Symptom notes must be 500 characters or fewer.');
  const duration = input.durationMinutes ?? null;
  if (duration !== null && (!Number.isInteger(duration) || duration < 1 || duration > 1440)) throw new Error('Duration must be between 1 and 1,440 minutes.');
  const now = new Date().toISOString();
  await withDatabaseLock(db, () => db.runAsync(
    `INSERT INTO symptom_entries (date, symptom, severity, note, created_at, updated_at, location, duration_minutes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(date, symptom) DO UPDATE SET
       severity = excluded.severity, note = excluded.note, updated_at = excluded.updated_at,
       location = excluded.location, duration_minutes = excluded.duration_minutes`,
    input.date, input.symptom, input.severity, note, now, now, input.location ?? null, duration,
  ));
}

export async function deleteSymptom(db: SQLiteDatabase, id: number): Promise<void> {
  if (!Number.isInteger(id) || id < 1) throw new Error('Invalid symptom entry.');
  await withDatabaseLock(db, () => db.runAsync('DELETE FROM symptom_entries WHERE id = ?', id));
}
