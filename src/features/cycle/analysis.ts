import { daysBetween } from '@/lib/date';
import type { CycleRecord } from './cycleRepository';

export const ALGORITHM_VERSION = '2.0 (calendar method)';

export interface HistoryRow { id: number; start: string; end: string | null; cycleDays: number | null; periodDays: number | null; note: string | null }

/** Newest first. A cycle's length is only known once the next one has started. */
export function cycleHistory(cycles: CycleRecord[]): HistoryRow[] {
  const sorted = [...cycles].sort((a, b) => a.start_date.localeCompare(b.start_date));
  return sorted.map((cycle, index) => {
    const next = sorted[index + 1];
    const cycleDays = next ? daysBetween(cycle.start_date, next.start_date) : null;
    const periodDays = cycle.end_date ? daysBetween(cycle.start_date, cycle.end_date) + 1 : null;
    const note = !cycle.end_date ? 'End date not recorded'
      : cycleDays !== null && (cycleDays < 15 || cycleDays > 60) ? 'Unusual gap, a period may be missing' : null;
    return { id: cycle.id, start: cycle.start_date, end: cycle.end_date, cycleDays, periodDays, note };
  }).reverse();
}

export function cycleStats(rows: HistoryRow[]) {
  const lengths = rows.map(row => row.cycleDays).filter((days): days is number => days !== null && days >= 15 && days <= 60);
  const periods = rows.map(row => row.periodDays).filter((days): days is number => days !== null);
  const mean = (values: number[]) => values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length * 10) / 10 : null;
  return {
    averageCycle: lengths.length >= 2 ? mean(lengths) : null,
    shortest: lengths.length ? Math.min(...lengths) : null,
    longest: lengths.length ? Math.max(...lengths) : null,
    averagePeriod: mean(periods),
    measuredCycles: lengths.length,
    endedPeriods: periods.length,
  };
}

export const EDUCATION: { title: string; body: string }[] = [
  { title: 'What counts as one cycle', body: 'From the first day of one period to the day before the next one starts.' },
  { title: 'Typical lengths', body: 'For adults, cycles of about 21 to 35 days are common. Teenagers often vary more.' },
  { title: 'The four phases', body: 'Period, follicular, ovulation and luteal. Their lengths differ between people and between months.' },
  { title: 'Why dates shift', body: 'Stress, illness, travel, sleep, weight change and some medicines can all move a period.' },
  { title: 'About fertile days', body: 'A calendar cannot detect ovulation. Never use these estimates to prevent or plan pregnancy without medical advice.' },
  { title: 'When to see a doctor', body: 'Periods stopping for three months, very heavy bleeding, severe pain, bleeding between periods, or a sudden big change.' },
];
