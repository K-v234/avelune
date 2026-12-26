import { buildWellnessMemory } from '../wellnessMemory';
import type { WellnessPatterns } from '../wellnessPatterns';
const emptyPatterns: WellnessPatterns = {
  entries: 0, moodCounts: { great: 0, good: 0, okay: 0, low: 0, difficult: 0 },
  averageEnergy: null, averageStress: null, averageSleepMinutes: null, averageWaterMl: null,
  highStressSleepMinutes: null, lowerStressSleepMinutes: null, highStressSleepSampleSize: 0, lowerStressSleepSampleSize: 0,
  stressSleepComparisonAvailable: false, mostLoggedMood: null, periodDayAverageEnergy: null, nonPeriodDayAverageEnergy: null,
  periodDayEnergySampleSize: 0, nonPeriodDayEnergySampleSize: 0, periodComparisonAvailable: false,
};
describe('local Wellness Memory', () => {
  it('creates observations only after minimum evidence thresholds are met', () => {
    const patterns = {
      ...emptyPatterns,
      moodCounts: { ...emptyPatterns.moodCounts, good: 6 },
      mostLoggedMood: 'good' as const,
      periodComparisonAvailable: true,
      periodDayAverageEnergy: 2,
      nonPeriodDayAverageEnergy: 4,
      periodDayEnergySampleSize: 7,
      nonPeriodDayEnergySampleSize: 9,
      stressSleepComparisonAvailable: true,
      highStressSleepMinutes: 400,
      lowerStressSleepMinutes: 500,
      highStressSleepSampleSize: 4,
      lowerStressSleepSampleSize: 8,
    };
    const symptoms = [{ symptom: 'cramps' }, { symptom: 'cramps' }, { symptom: 'cramps' }] as any;
    const checkins = Array.from({ length: 5 }, (_, index) => ({ slot: 'evening', id: index })) as any;
    const result = buildWellnessMemory(patterns, symptoms, checkins);
    expect(result.map(item => item.id)).toEqual(['mood', 'symptom', 'cycle-energy', 'stress-sleep', 'checkin-rhythm']);
    expect(result.find(item => item.id === 'cycle-energy')?.sampleSize).toBe(16);
    expect(result.find(item => item.id === 'stress-sleep')?.sampleSize).toBe(12);
  });
  it('does not invent memories from sparse logs', () => expect(buildWellnessMemory(emptyPatterns, [], [])).toEqual([]));
});
