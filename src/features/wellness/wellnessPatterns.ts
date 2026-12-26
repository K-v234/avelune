import type { DailyWellness, Mood } from '@/features/wellness/wellnessRepository';

const moodOrder: Mood[] = ['great', 'good', 'okay', 'low', 'difficult'];

export interface WellnessPatterns {
  entries: number;
  moodCounts: Record<Mood, number>;
  averageEnergy: number | null;
  averageStress: number | null;
  averageSleepMinutes: number | null;
  averageWaterMl: number | null;
  highStressSleepMinutes: number | null;
  lowerStressSleepMinutes: number | null;
  stressSleepComparisonAvailable: boolean;
  mostLoggedMood: Mood | null;
  periodDayAverageEnergy: number | null;
  nonPeriodDayAverageEnergy: number | null;
  periodComparisonAvailable: boolean;
}

function mean(values: number[]): number | null {
  return values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;
}

export function buildWellnessPatterns(records: DailyWellness[], periodDates: string[] = []): WellnessPatterns {
  const moodCounts = Object.fromEntries(moodOrder.map(mood => [mood, records.filter(record => record.mood === mood).length])) as Record<Mood, number>;
  const highStressSleep = records.filter(record => record.stress !== null && record.stress >= 4 && record.sleep_minutes !== null).map(record => record.sleep_minutes as number);
  const lowerStressSleep = records.filter(record => record.stress !== null && record.stress <= 3 && record.sleep_minutes !== null).map(record => record.sleep_minutes as number);
  const periodSet = new Set(periodDates);
  const periodEnergy = records.filter(record => periodSet.has(record.date) && record.energy !== null).map(record => record.energy as number);
  const nonPeriodEnergy = records.filter(record => !periodSet.has(record.date) && record.energy !== null).map(record => record.energy as number);
  const rankedMoods = moodOrder.filter(mood => moodCounts[mood] > 0).sort((a, b) => moodCounts[b] - moodCounts[a]);
  return {
    entries: records.length,
    moodCounts,
    averageEnergy: mean(records.filter(record => record.energy !== null).map(record => record.energy as number)),
    averageStress: mean(records.filter(record => record.stress !== null).map(record => record.stress as number)),
    averageSleepMinutes: mean(records.filter(record => record.sleep_minutes !== null).map(record => record.sleep_minutes as number)),
    averageWaterMl: mean(records.filter(record => record.water_ml > 0).map(record => record.water_ml)),
    highStressSleepMinutes: highStressSleep.length >= 3 ? mean(highStressSleep) : null,
    lowerStressSleepMinutes: lowerStressSleep.length >= 3 ? mean(lowerStressSleep) : null,
    stressSleepComparisonAvailable: highStressSleep.length >= 3 && lowerStressSleep.length >= 3,
    mostLoggedMood: rankedMoods[0] ?? null,
    periodDayAverageEnergy: periodEnergy.length >= 3 ? mean(periodEnergy) : null,
    nonPeriodDayAverageEnergy: nonPeriodEnergy.length >= 3 ? mean(nonPeriodEnergy) : null,
    periodComparisonAvailable: periodEnergy.length >= 3 && nonPeriodEnergy.length >= 3,
  };
}
