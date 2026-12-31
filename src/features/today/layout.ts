import type { SQLiteDatabase } from 'expo-sqlite';
import { withDatabaseLock } from '@/database/transactions';

export const SECTIONS = {
  notes: 'Love note', cycle: 'Cycle', checkin: 'Daily check-in', snapshot: 'Wellness snapshot', phase: 'Phase tips',
  ritual: 'Daily ritual', reflection: 'Reflection', comfort: 'Comfort Corner', recent: 'Recent activity',
} as const;
export const METRICS = { mood: 'Mood', water: 'Water', sleep: 'Sleep', energy: 'Energy', stress: 'Stress', activity: 'Activity', symptoms: 'Symptoms' } as const;
export const ACTIONS = { period: 'Period', checkin: 'Check-in', body: 'Symptoms & meals', insights: 'Insights' } as const;

export type SectionId = keyof typeof SECTIONS;
export type MetricId = keyof typeof METRICS;
export type ActionId = keyof typeof ACTIONS;
export interface TodayLayout { order: SectionId[]; hidden: SectionId[]; metrics: MetricId[]; actions: ActionId[] }

export const DEFAULT_LAYOUT: TodayLayout = {
  order: Object.keys(SECTIONS) as SectionId[], hidden: [],
  metrics: ['mood', 'water', 'sleep', 'energy'], actions: ['period', 'checkin', 'body'],
};

/** Keeps a stored layout usable after sections are added or removed by an update. */
export function normaliseLayout(value: unknown): TodayLayout {
  const input = (value && typeof value === 'object' ? value : {}) as Partial<Record<keyof TodayLayout, unknown>>;
  const pick = <T extends string>(list: unknown, known: object, fallback: T[]): T[] =>
    Array.isArray(list) ? [...new Set(list.filter((item): item is T => typeof item === 'string' && Object.prototype.hasOwnProperty.call(known, item)))] : fallback;
  const order = pick<SectionId>(input.order, SECTIONS, []);
  return {
    order: [...order, ...DEFAULT_LAYOUT.order.filter(id => !order.includes(id))],
    hidden: pick<SectionId>(input.hidden, SECTIONS, []),
    metrics: pick<MetricId>(input.metrics, METRICS, DEFAULT_LAYOUT.metrics),
    actions: pick<ActionId>(input.actions, ACTIONS, DEFAULT_LAYOUT.actions),
  };
}

export function moveSection(layout: TodayLayout, id: SectionId, step: -1 | 1): TodayLayout {
  const order = [...layout.order];
  const from = order.indexOf(id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= order.length) return layout;
  [order[from], order[to]] = [order[to], order[from]];
  return { ...layout, order };
}

export const toggle = <T,>(list: T[], item: T): T[] => list.includes(item) ? list.filter(value => value !== item) : [...list, item];

async function read(db: SQLiteDatabase, key: string): Promise<unknown> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', key);
  try { return row ? JSON.parse(row.value) : null; } catch { return null; }
}
async function write(db: SQLiteDatabase, key: string, value: unknown): Promise<void> {
  await withDatabaseLock(db, () => db.runAsync(
    'INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
    key, JSON.stringify(value), new Date().toISOString(),
  ));
}

export const loadLayout = async (db: SQLiteDatabase) => normaliseLayout(await read(db, 'today_layout'));
export const saveLayout = (db: SQLiteDatabase, layout: TodayLayout) => write(db, 'today_layout', layout);
export async function ritualDismissed(db: SQLiteDatabase, date: string): Promise<boolean> {
  return (await read(db, 'ritual_dismissed')) === date;
}
export const dismissRitual = (db: SQLiteDatabase, date: string) => write(db, 'ritual_dismissed', date);
