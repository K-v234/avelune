import type { DailyWellness, Mood } from '@/features/wellness/wellnessRepository';
import { addDays, parseLocalDate } from '@/lib/date';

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
  highStressSleepSampleSize: number;
  lowerStressSleepSampleSize: number;
  stressSleepComparisonAvailable: boolean;
  mostLoggedMood: Mood | null;
  periodDayAverageEnergy: number | null;
  nonPeriodDayAverageEnergy: number | null;
  periodDayEnergySampleSize: number;
  nonPeriodDayEnergySampleSize: number;
  periodComparisonAvailable: boolean;
}

function scoreMean(values: number[]): number | null {
  return values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length * 10) / 10 : null;
}

function mean(values: number[]): number | null {
  return values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;
}

export function buildWellnessPatterns(records: DailyWellness[], periodDates: string[] = []): WellnessPatterns {
  const moodCounts = Object.fromEntries(moodOrder.map(mood => [mood, records.filter(record => record.mood === mood).length])) as Record<Mood, number>;
  const highStressSleep = records.filter(record => record.stress !== null && record.stress >= 4 && record.sleep_minutes !== null).map(record => record.sleep_minutes as number);
  const lowerStressSleep = records.filter(record => record.stress !== null && record.stress <= 3 && record.sleep_minutes !== null).map(record => record.sleep_minutes as number);
  const periodSet = new Set(periodDates);
  const periodEnergyRows = records.filter(record => periodSet.has(record.date) && record.energy !== null);
  const nonPeriodEnergyRows = records.filter(record => !periodSet.has(record.date) && record.energy !== null);
  const periodEnergy = periodEnergyRows.map(record => record.energy as number);
  const nonPeriodEnergy = nonPeriodEnergyRows.map(record => record.energy as number);
  const periodDaySampleSize = new Set(periodEnergyRows.map(record => record.date)).size;
  const nonPeriodDaySampleSize = new Set(nonPeriodEnergyRows.map(record => record.date)).size;
  const rankedMoods = moodOrder.filter(mood => moodCounts[mood] > 0).sort((a, b) => moodCounts[b] - moodCounts[a]);
  return {
    entries: records.length,
    moodCounts,
    averageEnergy: scoreMean(records.filter(record => record.energy !== null).map(record => record.energy as number)),
    averageStress: scoreMean(records.filter(record => record.stress !== null).map(record => record.stress as number)),
    averageSleepMinutes: mean(records.filter(record => record.sleep_minutes !== null).map(record => record.sleep_minutes as number)),
    averageWaterMl: mean(records.filter(record => record.water_ml > 0).map(record => record.water_ml)),
    highStressSleepMinutes: highStressSleep.length >= 3 ? mean(highStressSleep) : null,
    lowerStressSleepMinutes: lowerStressSleep.length >= 3 ? mean(lowerStressSleep) : null,
    highStressSleepSampleSize: highStressSleep.length,
    lowerStressSleepSampleSize: lowerStressSleep.length,
    stressSleepComparisonAvailable: highStressSleep.length >= 3 && lowerStressSleep.length >= 3,
    mostLoggedMood: rankedMoods[0] ?? null,
    periodDayAverageEnergy: periodDaySampleSize >= 3 ? scoreMean(periodEnergy) : null,
    nonPeriodDayAverageEnergy: nonPeriodDaySampleSize >= 3 ? scoreMean(nonPeriodEnergy) : null,
    periodDayEnergySampleSize: periodDaySampleSize,
    nonPeriodDayEnergySampleSize: nonPeriodDaySampleSize,
    periodComparisonAvailable: periodDaySampleSize >= 3 && nonPeriodDaySampleSize >= 3,
  };
}


export interface WellnessChange {
  previous: number;
  current: number;
  difference: number;
}

export interface WellnessChanges {
  energy: WellnessChange | null;
  stress: WellnessChange | null;
  sleepMinutes: WellnessChange | null;
  activityMinutes: WellnessChange | null;
  waterMl: WellnessChange | null;
}

/** Compare two calendar windows; each side needs at least three real observations. */
export function buildWellnessChanges(records: DailyWellness[], referenceDate: string): WellnessChanges {
  parseLocalDate(referenceDate);
  const currentStart = addDays(referenceDate, -29);
  const previousStart = addDays(referenceDate, -59);
  const previousEnd = addDays(referenceDate, -30);
  const current = records.filter(record => record.date >= currentStart && record.date <= referenceDate);
  const previous = records.filter(record => record.date >= previousStart && record.date <= previousEnd);

  function compare(select: (record: DailyWellness) => number | null | undefined): WellnessChange | null {
    const before = previous.map(select).filter((value): value is number => value != null);
    const now = current.map(select).filter((value): value is number => value != null);
    if (before.length < 3 || now.length < 3) return null;
    const previousAverage = before.reduce((sum, value) => sum + value, 0) / before.length;
    const currentAverage = now.reduce((sum, value) => sum + value, 0) / now.length;
    const previousRounded = Number(previousAverage.toFixed(1));
    const currentRounded = Number(currentAverage.toFixed(1));
    return { previous: previousRounded, current: currentRounded, difference: Number((currentRounded - previousRounded).toFixed(1)) };
  }

  return {
    energy: compare(record => record.energy),
    stress: compare(record => record.stress),
    sleepMinutes: compare(record => record.sleep_minutes),
    activityMinutes: compare(record => record.activity_minutes),
    waterMl: compare(record => record.water_ml > 0 ? record.water_ml : null),
  };
}
