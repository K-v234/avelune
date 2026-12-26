import { daysBetween } from '@/lib/date';
import type { CycleRecord, PeriodDayRecord } from './cycleRepository';
import type { DailyWellness, Mood } from '@/features/wellness/wellnessRepository';
import type { SymptomEntry } from '@/features/symptoms/symptomRepository';
import type { MoodCheckin } from '@/features/wellness/moodCheckinRepository';

export interface CycleReplay {
  id: number;
  startDate: string;
  endDate: string;
  durationDays: number;
  flowDays: number;
  heavyFlowDays: number;
  symptomEntries: number;
  mostLoggedMood: Mood | null;
  averageEnergy: number | null;
  averageSleepMinutes: number | null;
}

function average(values: number[]): number | null {
  return values.length ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1)) : null;
}

/** Summarizes completed, user-logged cycles only; each calendar day contributes at most once. */
export function buildCycleReplays(
  cycles: CycleRecord[],
  periodDaysByCycle: Record<number, PeriodDayRecord[]>,
  wellness: DailyWellness[],
  symptoms: SymptomEntry[],
  checkins: MoodCheckin[],
): CycleReplay[] {
  return cycles
    .filter(cycle => cycle.end_date !== null)
    .sort((a, b) => b.start_date.localeCompare(a.start_date))
    .slice(0, 3)
    .map(cycle => {
      const endDate = cycle.end_date as string;
      const within = (date: string) => date >= cycle.start_date && date <= endDate;
      const flowDays = periodDaysByCycle[cycle.id] ?? [];
      const wellnessRows = wellness.filter(row => within(row.date));
      const checkinRows = checkins.filter(row => within(row.date));
      const symptomRows = symptoms.filter(row => within(row.date));
      const wellnessByDate = new Map(wellnessRows.map(row => [row.date, row]));
      const checkinsByDate = new Map<string, MoodCheckin[]>();
      for (const row of checkinRows) {
        const items = checkinsByDate.get(row.date) ?? [];
        items.push(row);
        checkinsByDate.set(row.date, items);
      }

      const dates = new Set([...wellnessByDate.keys(), ...checkinsByDate.keys()]);
      const moods: Mood[] = [];
      const energies: number[] = [];
      const sleep: number[] = [];
      for (const date of dates) {
        const daily = wellnessByDate.get(date);
        const slots = (checkinsByDate.get(date) ?? []).sort((a, b) =>
          ['morning', 'afternoon', 'evening', 'night'].indexOf(a.slot) -
          ['morning', 'afternoon', 'evening', 'night'].indexOf(b.slot),
        );
        const mood = slots.length ? slots[slots.length - 1].mood : daily?.mood;
        if (mood) moods.push(mood);
        if (daily?.energy !== null && daily?.energy !== undefined) {
          energies.push(daily.energy);
        } else {
          const logged = slots.map(item => item.energy).filter((value): value is number => value !== null);
          if (logged.length) energies.push(logged.reduce((sum, value) => sum + value, 0) / logged.length);
        }
        if (daily?.sleep_minutes !== null && daily?.sleep_minutes !== undefined) sleep.push(daily.sleep_minutes);
      }

      const moodCounts: Partial<Record<Mood, number>> = {};
      moods.forEach(mood => { moodCounts[mood] = (moodCounts[mood] ?? 0) + 1; });
      const rankedMoods = Object.entries(moodCounts) as [Mood, number][];
      rankedMoods.sort((a, b) => b[1] - a[1]);

      return {
        id: cycle.id,
        startDate: cycle.start_date,
        endDate,
        durationDays: daysBetween(cycle.start_date, endDate) + 1,
        flowDays: flowDays.length,
        heavyFlowDays: flowDays.filter(day => day.flow === 'heavy').length,
        symptomEntries: symptomRows.length,
        mostLoggedMood: rankedMoods[0]?.[0] ?? null,
        averageEnergy: average(energies),
        averageSleepMinutes: average(sleep),
      };
    });
}
