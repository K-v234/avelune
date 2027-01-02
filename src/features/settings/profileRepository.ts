import type { SQLiteDatabase } from 'expo-sqlite';
import { withDatabaseLock } from '@/database/transactions';

export async function hasProfile(db: SQLiteDatabase): Promise<boolean> {
  return Boolean(await db.getFirstAsync<{ id: number }>('SELECT id FROM profile WHERE id = 1'));
}

export async function getDisplayName(db: SQLiteDatabase): Promise<string> {
  return (await db.getFirstAsync<{ display_name: string | null }>('SELECT display_name FROM profile WHERE id = 1'))?.display_name ?? '';
}

export async function saveDisplayName(db: SQLiteDatabase, name: string): Promise<void> {
  await withDatabaseLock(db, () => db.runAsync(
    'INSERT INTO profile (id, display_name, created_at) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET display_name = excluded.display_name',
    name.trim() || null, new Date().toISOString()));
}
