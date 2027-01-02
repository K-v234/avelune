import type { SQLiteDatabase } from 'expo-sqlite';
import { withDatabaseLock } from '@/database/transactions';

export type KeepsakeKind = 'letter' | 'wish' | 'bag' | 'special' | 'medicine' | 'relief';
export interface Keepsake { id: number; kind: KeepsakeKind; title: string; body: string | null; date: string | null; done: number; created_at: string }

export const listKeepsakes = (db: SQLiteDatabase, kind: KeepsakeKind) =>
  db.getAllAsync<Keepsake>('SELECT * FROM keepsakes WHERE kind = ? ORDER BY id DESC LIMIT 500', kind);

export async function addKeepsake(db: SQLiteDatabase, kind: KeepsakeKind, title: string, extra: { body?: string | null; date?: string | null; done?: boolean } = {}): Promise<void> {
  const name = title.trim();
  const body = extra.body?.trim() || null;
  if (!name || name.length > 120) throw new Error('Give it a name of up to 120 characters.');
  if (body && body.length > 2000) throw new Error('Keep it under 2,000 characters.');
  await withDatabaseLock(db, () => db.runAsync('INSERT INTO keepsakes (kind, title, body, date, done, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    kind, name, body, extra.date ?? null, extra.done ? 1 : 0, new Date().toISOString()));
}

export async function setKeepsakeDone(db: SQLiteDatabase, id: number, done: boolean, date: string | null = null): Promise<void> {
  await withDatabaseLock(db, () => db.runAsync('UPDATE keepsakes SET done = ?, date = COALESCE(?, date) WHERE id = ?', done ? 1 : 0, date, id));
}

export async function removeKeepsake(db: SQLiteDatabase, id: number): Promise<void> {
  await withDatabaseLock(db, () => db.runAsync('DELETE FROM keepsakes WHERE id = ?', id));
}
