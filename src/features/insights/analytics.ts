import { addDays, daysBetween } from '@/lib/date';

export interface Point { date: string; value: number }

/** Week buckets ending today. Weeks with nothing recorded are left out, never shown as zero. */
export function weekly(points: Point[], today: string, mode: 'average' | 'total', weeks = 8) {
  const out: { start: string; value: number; days: number }[] = [];
  for (let index = weeks - 1; index >= 0; index--) {
    const end = addDays(today, -7 * index);
    const start = addDays(end, -6);
    const inside = points.filter(point => point.date >= start && point.date <= end);
    if (!inside.length) continue;
    const sum = inside.reduce((total, point) => total + point.value, 0);
    const days = new Set(inside.map(point => point.date)).size;
    out.push({ start, value: Math.round((mode === 'total' ? sum : sum / inside.length) * 10) / 10, days });
  }
  return out;
}

/** Every calendar day of a range, so gaps stay visible. */
export function datesBetween(start: string, end: string): string[] {
  const length = Math.min(daysBetween(start, end) + 1, 120);
  return Array.from({ length: Math.max(0, length) }, (_, index) => addDays(start, index));
}

export function countBy<T>(items: T[], key: (item: T) => string | null | undefined): [string, number][] {
  const counts = new Map<string, number>();
  for (const item of items) {
    const name = key(item);
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

export function variability(lengths: number[]): number | null {
  return lengths.length >= 3 ? Math.max(...lengths) - Math.min(...lengths) : null;
}

/** Average mood after longer and shorter nights; null until both groups have three days. */
export function moodBySleep(days: { sleep: number | null; mood: number | null }[]) {
  const usable = days.filter((day): day is { sleep: number; mood: number } => day.sleep !== null && day.mood !== null);
  const average = (group: { mood: number }[]) => Math.round(group.reduce((sum, day) => sum + day.mood, 0) / group.length * 10) / 10;
  const long = usable.filter(day => day.sleep >= 420);
  const short = usable.filter(day => day.sleep < 420);
  return long.length >= 3 && short.length >= 3 ? { long: average(long), short: average(short) } : null;
}
