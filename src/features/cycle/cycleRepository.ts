import type { SQLiteDatabase } from 'expo-sqlite';
import { addDays, daysBetween, parseLocalDate, toLocalDate } from '@/lib/date';
import { withSerializedTransaction } from '@/database/transactions';

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export type FlowLevel = 'spotting' | 'light' | 'medium' | 'heavy';
export interface CycleRecord {
  id: number;
  start_date: string;
  end_date: string | null;
  created_at: string;
  updated_at: string;
}
export interface PeriodDayRecord {
  id: number;
  cycle_id: number;
  date: string;
  flow: FlowLevel;
}

function today(): string {
  return toLocalDate(new Date());
}

export async function listCycles(db: SQLiteDatabase): Promise<CycleRecord[]> {
  return db.getAllAsync<CycleRecord>('SELECT id, start_date, end_date, created_at, updated_at FROM cycles ORDER BY start_date DESC');
}

export async function listPeriodDays(db: SQLiteDatabase, cycleId: number): Promise<PeriodDayRecord[]> {
  return db.getAllAsync<PeriodDayRecord>(
    'SELECT id, cycle_id, date, flow FROM period_days WHERE cycle_id = ? ORDER BY date ASC',
    cycleId,
  );
}

export async function startPeriod(db: SQLiteDatabase, startDate = today(), initialFlow: FlowLevel = 'medium'): Promise<number> {
  parseLocalDate(startDate);
  if (startDate > today()) throw new Error('A period start date cannot be in the future.');
  if (!['spotting', 'light', 'medium', 'heavy'].includes(initialFlow)) throw new Error('Choose a valid flow level.');
  const now = new Date().toISOString();
  let cycleId = 0;

  await withSerializedTransaction(db, async () => {
    const active = await db.getFirstAsync<{ id: number }>('SELECT id FROM cycles WHERE end_date IS NULL LIMIT 1');
    if (active) throw new Error('There is already an active period. End it before starting another.');
    const previous = await db.getFirstAsync<{ start_date: string; end_date: string | null }>(
      'SELECT start_date, end_date FROM cycles ORDER BY start_date DESC LIMIT 1',
    );
    if (previous && startDate <= previous.start_date) throw new Error('A new period must start after the previous period.');
    if (previous?.end_date && startDate <= previous.end_date) throw new Error('A new period cannot overlap the previous period.');

    const result = await db.runAsync(
      'INSERT INTO cycles (start_date, created_at, updated_at) VALUES (?, ?, ?)',
      startDate, now, now,
    );
    cycleId = result.lastInsertRowId;
    await db.runAsync(
      'INSERT INTO period_days (cycle_id, date, flow, created_at) VALUES (?, ?, ?, ?)',
      cycleId, startDate, initialFlow, now,
    );
  });
  return cycleId;
}

export async function logPeriodDay(db: SQLiteDatabase, cycleId: number, date: string, flow: FlowLevel): Promise<void> {
  parseLocalDate(date);
  if (date > today()) throw new Error('A period day cannot be in the future.');
  if (!['spotting', 'light', 'medium', 'heavy'].includes(flow)) throw new Error('Choose a valid flow level.');

  await withSerializedTransaction(db, async () => {
    const cycle = await db.getFirstAsync<CycleRecord>('SELECT * FROM cycles WHERE id = ?', cycleId);
    if (!cycle) throw new Error('Cycle not found.');
    if (date < cycle.start_date || (cycle.end_date && date > cycle.end_date)) throw new Error('Date is outside this period.');
    const existingDay = await db.getFirstAsync<{ cycle_id: number }>('SELECT cycle_id FROM period_days WHERE date = ?', date);
    if (existingDay && existingDay.cycle_id !== cycleId) throw new Error('This date is already recorded in another period.');
    await db.runAsync(
      `INSERT INTO period_days (cycle_id, date, flow, created_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(date) DO UPDATE SET flow = excluded.flow`,
      cycleId, date, flow, new Date().toISOString(),
    );
  });
}

export async function endPeriod(db: SQLiteDatabase, cycleId: number, endDate = today()): Promise<void> {
  parseLocalDate(endDate);
  if (endDate > today()) throw new Error('A period cannot end in the future.');

  await withSerializedTransaction(db, async () => {
    const cycle = await db.getFirstAsync<CycleRecord>('SELECT * FROM cycles WHERE id = ?', cycleId);
    if (!cycle) throw new Error('Cycle not found.');
    if (cycle.end_date) throw new Error('This period has already ended.');
    if (endDate < cycle.start_date) throw new Error('End date cannot be before the start date.');
    const lastLoggedDay = await db.getFirstAsync<{ date: string | null }>(
      'SELECT MAX(date) AS date FROM period_days WHERE cycle_id = ?',
      cycleId,
    );
    if (lastLoggedDay?.date && endDate < lastLoggedDay.date) {
      throw new Error('End date cannot be before the last logged period day.');
    }
    const result = await db.runAsync(
      'UPDATE cycles SET end_date = ?, updated_at = ? WHERE id = ? AND end_date IS NULL',
      endDate, new Date().toISOString(), cycleId,
    );
    if (result.changes !== 1) throw new Error('This period changed before it could be ended. Refresh and try again.');
  });
}

export function averageCycleLength(cycles: CycleRecord[]): number | null {
  const sorted = [...cycles].sort((a, b) => a.start_date.localeCompare(b.start_date));
  const lengths: number[] = [];
  for (let i = 1; i < sorted.length; i += 1) {
    const days = daysBetween(sorted[i - 1].start_date, sorted[i].start_date);
    if (days >= 15 && days <= 60) lengths.push(days);
  }
  if (!lengths.length) return null;
  return Math.round(median(lengths));
}

export function estimateNextPeriod(cycles: CycleRecord[]): { date: string; cycleLength: number; basedOn: number } | null {
  const completeStarts = [...cycles].sort((a, b) => a.start_date.localeCompare(b.start_date));
  if (completeStarts.length < 2) return null;
  const intervals: number[] = [];
  for (let i = 1; i < completeStarts.length; i += 1) {
    const interval = daysBetween(completeStarts[i - 1].start_date, completeStarts[i].start_date);
    if (interval >= 15 && interval <= 60) intervals.push(interval);
  }
  if (!intervals.length) return null;
  const recent = intervals.slice(-6);
  const length = Math.round(median(recent));
  return { date: addDays(completeStarts[completeStarts.length - 1].start_date, length), cycleLength: length, basedOn: recent.length };
}

const MAX_PERIOD_DAYS = 15;

async function assertValidRange(db: SQLiteDatabase, start: string, end: string | null, ignoreId: number): Promise<void> {
  parseLocalDate(start);
  if (end !== null) parseLocalDate(end);
  if (start > today() || (end !== null && end > today())) throw new Error('Period dates cannot be in the future.');
  if (end !== null && end < start) throw new Error('End date cannot be before the start date.');
  if (end !== null && daysBetween(start, end) + 1 > MAX_PERIOD_DAYS) throw new Error(`One period can be at most ${MAX_PERIOD_DAYS} days.`);
  const others = (await db.getAllAsync<CycleRecord>('SELECT * FROM cycles WHERE id != ?', ignoreId));
  const last = end ?? today();
  if (others.some(other => other.start_date <= last && (other.end_date ?? today()) >= start)) {
    throw new Error('These dates overlap another recorded period.');
  }
  if (end === null && others.some(other => other.start_date > start)) throw new Error('Only the latest period can be in progress.');
}

/** Adds a finished period anywhere in history, in any order. */
export async function addPastPeriod(db: SQLiteDatabase, start: string, end: string, flow: FlowLevel = 'medium'): Promise<void> {
  await withSerializedTransaction(db, async () => {
    await assertValidRange(db, start, end, 0);
    const now = new Date().toISOString();
    const result = await db.runAsync('INSERT INTO cycles (start_date, end_date, created_at, updated_at) VALUES (?, ?, ?, ?)', start, end, now, now);
    await db.runAsync('INSERT INTO period_days (cycle_id, date, flow, created_at) VALUES (?, ?, ?, ?)', result.lastInsertRowId, start, flow, now);
  });
}

/** Corrects a period's dates. A null end keeps it in progress. Flow days outside the new range are removed. */
export async function updatePeriod(db: SQLiteDatabase, id: number, start: string, end: string | null): Promise<void> {
  await withSerializedTransaction(db, async () => {
    await assertValidRange(db, start, end, id);
    const now = new Date().toISOString();
    const result = await db.runAsync('UPDATE cycles SET start_date = ?, end_date = ?, updated_at = ? WHERE id = ?', start, end, now, id);
    if (result.changes !== 1) throw new Error('Period not found.');
    await db.runAsync('DELETE FROM period_days WHERE cycle_id = ? AND (date < ? OR date > ?)', id, start, end ?? today());
    await db.runAsync("INSERT OR IGNORE INTO period_days (cycle_id, date, flow, created_at) VALUES (?, ?, 'medium', ?)", id, start, now);
  });
}

export async function deletePeriod(db: SQLiteDatabase, id: number): Promise<void> {
  await withSerializedTransaction(db, async () => {
    await db.runAsync('DELETE FROM period_days WHERE cycle_id = ?', id);
    await db.runAsync('DELETE FROM cycles WHERE id = ?', id);
  });
}
