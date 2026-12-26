import { daysBetween } from '@/lib/date';
import type { CycleRecord, PeriodDayRecord } from './cycleRepository';
import type { DailyWellness, Mood } from '@/features/wellness/wellnessRepository';
import type { SymptomEntry } from '@/features/symptoms/symptomRepository';
import type { MoodCheckin } from '@/features/wellness/moodCheckinRepository';
export interface CycleReplay {
  id: number; startDate: string; endDate: string; durationDays: number;
  flowDays: number; heavyFlowDays: number; symptomEntries: number;
  mostLoggedMood: Mood | null; averageEnergy: number | null; averageSleepMinutes: number | null;
}
function average(values: number[]): number | null {
  return values.length ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1)) : null;
}
/** Summarizes completed, user-logged cycles only; missing days are never inferred. */
export function buildCycleReplays(cycles: CycleRecord[], periodDaysByCycle: Record<number, PeriodDayRecord[]>, wellness: DailyWellness[], symptoms: SymptomEntry[], checkins: MoodCheckin[]): CycleReplay[] {
  return cycles.filter(cycle => cycle.end_date !== null).sort((a, b) => b.start_date.localeCompare(a.start_date)).slice(0, 3).map(cycle => {
    const endDate = cycle.end_date as string;
    const within = (date: string) => date >= cycle.start_date && date <= endDate;
    const flowDays = periodDaysByCycle[cycle.id] ?? [];
    const wellnessRows = wellness.filter(row => within(row.date));
    const checkinRows = checkins.filter(row => within(row.date));
    const symptomRows = symptoms.filter(row => within(row.date));
    const moodCounts: Partial<Record<Mood, number>> = {};
    [...wellnessRows.map(row => row.mood), ...checkinRows.map(row => row.mood)]
      .filter((mood): mood is Mood => mood !== null)
      .forEach(mood => { moodCounts[mood] = (moodCounts[mood] ?? 0) + 1; });
    const moods = Object.entries(moodCounts) as [Mood, number][];
    moods.sort((a, b) => b[1] - a[1]);
    const energy = [...wellnessRows.map(row => row.energy), ...checkinRows.map(row => row.energy)].filter((v): v is number => v !== null);
    const sleep = wellnessRows.map(row => row.sleep_minutes).filter((v): v is number => v !== null);
    return {
      id: cycle.id, startDate: cycle.start_date, endDate,
      durationDays: daysBetween(cycle.start_date, endDate) + 1,
      flowDays: flowDays.length, heavyFlowDays: flowDays.filter(day => day.flow === 'heavy').length,
      symptomEntries: symptomRows.length, mostLoggedMood: moods[0]?.[0] ?? null,
      averageEnergy: average(energy), averageSleepMinutes: average(sleep),
    };
  });
}
