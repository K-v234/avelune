import type { SQLiteDatabase } from 'expo-sqlite';
import { withSerializedTransaction } from '@/database/transactions';
import { parseLocalDate } from '@/lib/date';

export type NoteWhen = 'any' | 'period' | 'date';
export interface LoveNote { id: string; text: string; when: NoteWhen; date: string | null; favorite?: boolean }

// Stored in app_settings so encrypted backup and "Delete all" already cover it.
const KEY = 'love_notes';

export async function listNotes(db: SQLiteDatabase): Promise<LoveNote[]> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', KEY);
  if (!row) return [];
  try {
    const parsed: unknown = JSON.parse(row.value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((note): note is LoveNote => Boolean(note) && typeof note.id === 'string' && typeof note.text === 'string' && ['any', 'period', 'date'].includes(note.when));
  } catch {
    return [];
  }
}

async function change(db: SQLiteDatabase, edit: (notes: LoveNote[]) => LoveNote[]): Promise<void> {
  await withSerializedTransaction(db, async () => {
    const next = edit(await listNotes(db));
    await db.runAsync(
      'INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
      KEY, JSON.stringify(next), new Date().toISOString(),
    );
  });
}

export async function addNote(db: SQLiteDatabase, text: string, when: NoteWhen, date: string | null): Promise<void> {
  const clean = text.trim();
  if (!clean || clean.length > 500) throw new Error('Write a note of 1 to 500 characters.');
  if (when === 'date') parseLocalDate(date ?? '');
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await change(db, notes => {
    if (notes.length >= 100) throw new Error('You can keep up to 100 notes.');
    return [...notes, { id, text: clean, when, date: when === 'date' ? date : null }];
  });
}

export async function deleteNote(db: SQLiteDatabase, id: string): Promise<void> {
  await change(db, notes => notes.filter(note => note.id !== id));
}

export async function updateNote(db: SQLiteDatabase, id: string, edit: { text?: string; favorite?: boolean }): Promise<void> {
  const text = edit.text?.trim();
  if (text !== undefined && (!text || text.length > 500)) throw new Error('Write a note of 1 to 500 characters.');
  await change(db, notes => notes.map(note => note.id === id ? { ...note, ...edit, ...(text ? { text } : {}) } : note));
}

/** A dated note wins on its day, then period notes, then everyday ones. One per day. */
export function pickNote(notes: LoveNote[], today: string, inPeriod: boolean): LoveNote | null {
  const pools = [
    notes.filter(note => note.when === 'date' && note.date === today),
    inPeriod ? notes.filter(note => note.when === 'period') : [],
    notes.filter(note => note.when === 'any'),
  ];
  const pool = pools.find(items => items.length);
  if (!pool) return null;
  const dayNumber = Math.floor(parseLocalDate(today).getTime() / 86_400_000);
  return pool[dayNumber % pool.length];
}
