import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { applyTheme, type ThemeMode, type ThemeName } from '@/constants/theme';
import { withDatabaseLock } from '@/database/transactions';
import { preferences, subscribePreferences } from './preferences';

let mode: ThemeMode = 'light';
let resolved: ThemeName = 'light';
const listeners = new Set<() => void>();

export function resolveTheme(choice: ThemeMode, system: string | null | undefined): ThemeName {
  return choice === 'system' ? (system === 'light' ? 'light' : 'dark') : choice;
}

function update(next: ThemeMode) {
  mode = next;
  resolved = resolveTheme(next, Appearance.getColorScheme());
  applyTheme(resolved, preferences().accent);
  listeners.forEach(listener => listener());
}

// Registered before any screen subscribes, so colours are swapped before they redraw.
subscribePreferences(() => applyTheme(resolved, preferences().accent));

applyTheme(resolved);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  const system = Appearance.addChangeListener(() => { if (mode === 'system') update(mode); });
  return () => { listeners.delete(listener); system.remove(); };
};

export const useThemeName = () => useSyncExternalStore(subscribe, () => resolved);
export const useThemeMode = () => useSyncExternalStore(subscribe, () => mode);

export async function loadTheme(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', 'theme');
  update(row?.value === 'dark' || row?.value === 'system' ? row.value : 'light');
}

export async function saveTheme(db: SQLiteDatabase, next: ThemeMode): Promise<void> {
  await withDatabaseLock(db, () => db.runAsync(
    'INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
    'theme', next, new Date().toISOString(),
  ));
  update(next);
}

/** Used after "Delete all" or a restore. */
export const resetTheme = () => update('light');
