import type { SQLiteDatabase } from 'expo-sqlite';
import { withDatabaseLock } from '@/database/transactions';
import { parseLocalDate, toLocalDate } from '@/lib/date';
import type { Mood } from '@/features/wellness/wellnessRepository';

export interface JournalEntry { id: number; date: string; body: string; mood: Mood | null; tags: string; created_at: string; updated_at: string }
export interface JournalInput { id?: number | null; date: string; body: string; mood?: Mood | null; tags?: string }

/** "Calm, work, calm" becomes "calm, work". */
export function cleanTags(value: string): string {
  return [...new Set(value.split(',').map(tag => tag.trim().toLowerCase()).filter(Boolean))].slice(0, 8).join(', ').slice(0, 200);
}

export async function listJournal(db: SQLiteDatabase, limit = 100): Promise<JournalEntry[]> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 1000) throw new Error('Journal limit must be between 1 and 1,000.');
  return db.getAllAsync<JournalEntry>('SELECT * FROM journal_entries ORDER BY date DESC, id DESC LIMIT ?', limit);
}

export async function saveJournal(db: SQLiteDatabase, input: JournalInput): Promise<void> {
  parseLocalDate(input.date);
  if (input.date > toLocalDate(new Date())) throw new Error('Journal entries cannot be dated in the future.');
  const body = input.body.trim();
  if (!body || body.length > 4000) throw new Error('Write between 1 and 4,000 characters.');
  const tags = cleanTags(input.tags ?? '');
  const now = new Date().toISOString();
  await withDatabaseLock(db, () => input.id
    ? db.runAsync('UPDATE journal_entries SET date = ?, body = ?, mood = ?, tags = ?, updated_at = ? WHERE id = ?', input.date, body, input.mood ?? null, tags, now, input.id)
    : db.runAsync('INSERT INTO journal_entries (date, body, mood, tags, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', input.date, body, input.mood ?? null, tags, now, now));
}

export async function deleteJournal(db: SQLiteDatabase, id: number): Promise<void> {
  if (!Number.isInteger(id) || id < 1) throw new Error('Invalid journal entry.');
  await withDatabaseLock(db, () => db.runAsync('DELETE FROM journal_entries WHERE id = ?', id));
}
