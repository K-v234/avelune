import { daysBetween, parseLocalDate, toLocalDate, type LocalDate } from '@/lib/date';

/** Days until the next yearly occurrence; 29 February falls on 1 March in ordinary years. */
export function daysUntilNext(date: string, today: LocalDate): number {
  const original = parseLocalDate(date);
  const year = parseLocalDate(today).getUTCFullYear();
  const on = (y: number) => toLocalDate(new Date(y, original.getUTCMonth(), original.getUTCDate()));
  const next = on(year) >= today ? on(year) : on(year + 1);
  return daysBetween(today, next);
}

export function parseTime(text: string): { hour: number; minute: number } | null {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(text.trim());
  return match ? { hour: Number(match[1]), minute: Number(match[2]) } : null;
}

export function reliefSummary(rows: { title: string; done: number }[]): { title: string; helped: number; tried: number }[] {
  const byName = new Map<string, { title: string; helped: number; tried: number }>();
  for (const row of rows) {
    const item = byName.get(row.title) ?? { title: row.title, helped: 0, tried: 0 };
    item.tried += 1;
    item.helped += row.done ? 1 : 0;
    byName.set(row.title, item);
  }
  return [...byName.values()].sort((a, b) => b.helped - a.helped);
}
