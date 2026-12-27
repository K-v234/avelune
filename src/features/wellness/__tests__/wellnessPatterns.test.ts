import { buildWellnessPatterns } from '../wellnessPatterns';
import type { DailyWellness } from '@/features/wellness/wellnessRepository';

function record(date: string, values: Partial<DailyWellness> = {}): DailyWellness {
  return {
    date, mood: null, energy: null, stress: null, water_ml: 0, sleep_minutes: null,
    activity_minutes: null, note: null, created_at: date, updated_at: date, ...values,
  };
}

describe('wellness pattern summaries', () => {
  it('summarizes only values that were actually logged', () => {
    const result = buildWellnessPatterns([
      record('2026-01-01', { mood: 'good', energy: 4, water_ml: 500 }),
      record('2026-01-02', { mood: 'good', energy: 2, water_ml: 0 }),
      record('2026-01-03', { mood: 'low', energy: null, water_ml: 700 }),
    ]);
    expect(result.entries).toBe(3);
    expect(result.mostLoggedMood).toBe('good');
    expect(result.averageEnergy).toBe(3);
    expect(result.averageWaterMl).toBe(600);
  });

  it('withholds stress and sleep comparisons without three records in each group', () => {
    const result = buildWellnessPatterns([
      record('2026-01-01', { stress: 4, sleep_minutes: 400 }),
      record('2026-01-02', { stress: 2, sleep_minutes: 450 }),
    ]);
    expect(result.stressSleepComparisonAvailable).toBe(false);
    expect(result.highStressSleepMinutes).toBeNull();
    expect(result.lowerStressSleepMinutes).toBeNull();
    expect(result.highStressSleepSampleSize).toBe(1);
    expect(result.lowerStressSleepSampleSize).toBe(1);
  });

  it('compares energy on recorded period days only with enough entries in both groups', () => {
    const records = [
      ...[2, 3, 2].map((energy, i) => record('2026-02-0' + (i + 1), { energy })),
      ...[4, 5, 4].map((energy, i) => record('2026-02-1' + (i + 1), { energy })),
    ];
    const result = buildWellnessPatterns(records, ['2026-02-01', '2026-02-02', '2026-02-03']);
    expect(result.periodComparisonAvailable).toBe(true);
    expect(result.periodDayAverageEnergy).toBe(2.3);
    expect(result.nonPeriodDayAverageEnergy).toBe(4.3);
    expect(result.periodDayEnergySampleSize).toBe(3);
    expect(result.nonPeriodDayEnergySampleSize).toBe(3);
  });

  it('counts unique calendar days, not multiple entries for the same date', () => {
    const result = buildWellnessPatterns([
      record('2026-02-01', { energy: 2 }),
      record('2026-02-01', { energy: 3 }),
      record('2026-02-02', { energy: 2 }),
    ], ['2026-02-01', '2026-02-02']);
    expect(result.periodDayEnergySampleSize).toBe(2);
    expect(result.periodComparisonAvailable).toBe(false);
  });

  it('compares logged sleep groups only after sufficient observations', () => {
    const records = [
      ...[400, 420, 440].map((sleep, i) => record('2026-01-0' + (i + 1), { stress: 4, sleep_minutes: sleep })),
      ...[480, 500, 520].map((sleep, i) => record('2026-01-1' + (i + 1), { stress: 2, sleep_minutes: sleep })),
    ];
    const result = buildWellnessPatterns(records);
    expect(result.stressSleepComparisonAvailable).toBe(true);
    expect(result.highStressSleepMinutes).toBe(420);
    expect(result.lowerStressSleepMinutes).toBe(500);
    expect(result.highStressSleepSampleSize).toBe(3);
    expect(result.lowerStressSleepSampleSize).toBe(3);
  });
});
