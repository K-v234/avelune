import { useSyncExternalStore } from 'react';
import type { SQLiteDatabase } from 'expo-sqlite';
import { getSetting, setSetting } from '@/features/settings/settingsRepository';

export const DEFAULT_PREFERENCES = {
  accent: 'lavender' as 'lavender' | 'rose' | 'teal',
  motion: 'full' as 'full' | 'subtle' | 'off',
  dateFormat: 'medium' as 'medium' | 'numeric' | 'iso',
  waterUnit: 'ml' as 'ml' | 'floz',
  tone: 'brief' as 'brief' | 'warm',
  lockMinutes: 0 as 0 | 1 | 5,
  gentle: false,
};
export type Preferences = typeof DEFAULT_PREFERENCES;

const CHOICES: { [K in keyof Preferences]: readonly Preferences[K][] } = {
  accent: ['lavender', 'rose', 'teal'], motion: ['full', 'subtle', 'off'], dateFormat: ['medium', 'numeric', 'iso'],
  waterUnit: ['ml', 'floz'], tone: ['brief', 'warm'], lockMinutes: [0, 1, 5], gentle: [false, true],
};

/** Unknown or damaged values fall back to the default, one field at a time. */
export function readPreferences(stored: string | null): Preferences {
  let parsed: Record<string, unknown> = {};
  try { parsed = JSON.parse(stored ?? '{}') ?? {}; } catch { /* use defaults */ }
  const result: Record<string, unknown> = { ...DEFAULT_PREFERENCES };
  for (const [key, allowed] of Object.entries(CHOICES)) {
    if ((allowed as readonly unknown[]).includes(parsed[key])) result[key] = parsed[key];
  }
  return result as Preferences;
}

let current: Preferences = DEFAULT_PREFERENCES;
const listeners = new Set<() => void>();
const publish = (next: Preferences) => { current = next; listeners.forEach(listener => listener()); };
export const subscribePreferences = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export const preferences = () => current;
export const usePreferences = () => useSyncExternalStore(subscribePreferences, preferences);
export const resetPreferences = () => publish(DEFAULT_PREFERENCES);
export async function loadPreferences(db: SQLiteDatabase): Promise<void> {
  const [stored, gentle] = await Promise.all([getSetting(db, 'preferences'), getSetting(db, 'gentle_mode')]);
  // Gentle Mode keeps its original setting as the source of truth.
  publish({ ...readPreferences(stored), gentle: gentle === 'enabled' });
}
export async function savePreferences(db: SQLiteDatabase, change: Partial<Preferences>): Promise<void> {
  const next = { ...current, ...change };
  await setSetting(db, 'preferences', JSON.stringify(next));
  publish(next);
}

const ML_PER_FLOZ = 29.5735;
export const formatWater = (ml: number) => current.waterUnit === 'floz' ? `${Math.round(ml / ML_PER_FLOZ * 10) / 10} fl oz` : `${ml} ml`;
export const toMillilitres = (amount: number) => current.waterUnit === 'floz' ? Math.round(amount * ML_PER_FLOZ) : amount;
export const fromMillilitres = (ml: number) => current.waterUnit === 'floz' ? Math.round(ml / ML_PER_FLOZ * 10) / 10 : ml;
