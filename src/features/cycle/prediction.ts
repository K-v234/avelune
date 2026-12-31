import { addDays, daysBetween } from '@/lib/date';
import type { CycleRecord } from './cycleRepository';

export type Phase = 'period' | 'follicular' | 'fertile' | 'luteal' | 'late';
export interface Forecast {
  cycleDay: number;
  cycleLength: number;
  periodLength: number;
  /** Number of real start-to-start intervals behind the estimate. 0 means a typical 28-day assumption. */
  basedOn: number;
  /** Half-width of the next-period window, in days. */
  spread: number;
  nextStart: string;
  daysUntilNext: number;
  lateDays: number;
  ovulation: string;
  fertileStart: string;
  fertileEnd: string;
  phase: Phase;
  confidence: 'low' | 'medium' | 'high';
  /** Average days between past estimates and the real start, replayed from her own history. */
  typicalError: number | null;
  /** Unusually long or short cycles left out of the estimate. */
  skipped: number;
  upcoming: { start: string; end: string; fertileStart: string; fertileEnd: string; ovulation: string }[];
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return Math.round(sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2);
}

/** Drops one-off cycles far from her usual length, such as a missed log or an ill month. */
function usual(values: number[]): number[] {
  if (values.length < 4) return values;
  const middle = median(values);
  const kept = values.filter(value => Math.abs(value - middle) <= 7);
  return kept.length >= 3 ? kept : values;
}

/** Recent cycles count more than older ones. */
function estimateLength(values: number[]): number {
  if (!values.length) return 28;
  const kept = usual(values.slice(-6));
  return median(kept.flatMap((value, index) => Array<number>(index >= kept.length - 3 ? 2 : 1).fill(value)));
}

function backtest(values: number[]): number | null {
  const errors = values.slice(2).map((actual, index) => Math.abs(actual - estimateLength(values.slice(0, index + 2))));
  return errors.length ? Math.round(errors.slice(-6).reduce((a, b) => a + b, 0) / Math.min(errors.length, 6) * 10) / 10 : null;
}

export function cycleIntervals(cycles: CycleRecord[]): { start: string; days: number }[] {
  const sorted = [...cycles].sort((a, b) => a.start_date.localeCompare(b.start_date));
  return sorted.slice(1)
    .map((cycle, index) => ({ start: sorted[index].start_date, days: daysBetween(sorted[index].start_date, cycle.start_date) }))
    .filter(item => item.days >= 15 && item.days <= 60);
}

/** Calendar-method estimate. Not suitable for contraception or diagnosis. */
export function buildForecast(cycles: CycleRecord[], today: string): Forecast | null {
  const past = cycles.filter(cycle => cycle.start_date <= today).sort((a, b) => a.start_date.localeCompare(b.start_date));
  const last = past[past.length - 1];
  if (!last) return null;
  const history = cycleIntervals(past).map(item => item.days);
  const window = history.slice(-6);
  const recent = usual(window);
  const cycleLength = estimateLength(history);
  const spread = recent.length >= 2 ? Math.max(1, Math.ceil((Math.max(...recent) - Math.min(...recent)) / 2)) : 3;
  const confidence = recent.length >= 4 && spread <= 2 ? 'high' as const : recent.length >= 2 && spread <= 4 ? 'medium' as const : 'low' as const;
  const typicalError = backtest(history);
  const skipped = window.length - recent.length;
  const lengths = past.filter(cycle => cycle.end_date).slice(-6)
    .map(cycle => daysBetween(cycle.start_date, cycle.end_date as string) + 1);
  const periodLength = lengths.length ? median(lengths) : 5;

  const windowFor = (start: string) => {
    // Ovulation is commonly estimated 14 days before the following period.
    const ovulation = addDays(start, cycleLength - 14);
    return { ovulation, fertileStart: addDays(ovulation, -5), fertileEnd: addDays(ovulation, 1) };
  };
  const cycleDay = daysBetween(last.start_date, today) + 1;
  const nextStart = addDays(last.start_date, cycleLength);
  const daysUntilNext = daysBetween(today, nextStart);
  const lateDays = last.end_date === null ? 0 : Math.max(0, -daysUntilNext);
  const current = windowFor(last.start_date);

  let phase: Phase = 'follicular';
  if (last.end_date === null || today <= last.end_date) phase = 'period';
  else if (lateDays > 0) phase = 'late';
  else if (today >= current.fertileStart && today <= current.fertileEnd) phase = 'fertile';
  else if (today > current.fertileEnd) phase = 'luteal';

  const upcoming = [1, 2, 3].map(n => {
    const start = addDays(last.start_date, cycleLength * n);
    return { start, end: addDays(start, periodLength - 1), ...windowFor(start) };
  });
  return { cycleDay, cycleLength, periodLength, basedOn: recent.length, spread, confidence, typicalError, skipped, nextStart, daysUntilNext, lateDays, ...current, phase, upcoming };
}

export const PHASE_INFO: Record<Phase, { title: string; tips: string[] }> = {
  period: { title: 'Period', tips: ['A warm compress on the lower belly or back may ease cramps.', 'Drink water regularly and include iron-rich food such as greens, dal or dates.', 'Gentle stretching or a short walk is enough. Rest is fine too.'] },
  follicular: { title: 'Follicular phase', tips: ['Many people notice energy rising. A good time to try something active.', 'Include protein and fruit in your meals.', 'Note how you sleep this week, so you can compare later.'] },
  fertile: { title: 'Estimated fertile window', tips: ['These dates are estimates. Never use them to prevent pregnancy.', 'Keep water nearby, especially in warm weather.', 'Some notice changes in discharge or mild one-sided twinges.'] },
  luteal: { title: 'Luteal phase', tips: ['Cravings and mood shifts are common. Be kind to yourself.', 'Regular meals and less caffeine may help with bloating or restlessness.', 'Keep pads or your preferred product in your bag.'] },
  late: { title: 'Period later than estimated', tips: ['Cycles often shift with stress, illness, travel or sleep changes.', 'If pregnancy is possible, a home test is a sensible next step.', 'Speak to a doctor if periods stop for three months or keep changing a lot.'] },
};
