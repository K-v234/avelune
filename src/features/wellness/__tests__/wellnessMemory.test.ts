import { buildWellnessMemory } from '../wellnessMemory';
import type { WellnessPatterns } from '../wellnessPatterns';
const emptyPatterns: WellnessPatterns = {
  entries: 0, moodCounts: { great: 0, good: 0, okay: 0, low: 0, difficult: 0 },
  averageEnergy: null, averageStress: null, averageSleepMinutes: null, averageWaterMl: null,
  highStressSleepMinutes: null, lowerStressSleepMinutes: null, stressSleepComparisonAvailable: false,
  mostLoggedMood: null, periodDayAverageEnergy: null, nonPeriodDayAverageEnergy: null, periodComparisonAvailable: false,
};
describe('local Wellness Memory', () => {
  it('creates observations only after minimum evidence thresholds are met', () => {
    const patterns = { ...emptyPatterns, moodCounts: { ...emptyPatterns.moodCounts, good: 6 }, mostLoggedMood: 'good' as const };
    const symptoms = [{ symptom: 'cramps' }, { symptom: 'cramps' }, { symptom: 'cramps' }] as any;
    const checkins = Array.from({ length: 5 }, (_, index) => ({ slot: 'evening', id: index })) as any;
    const result = buildWellnessMemory(patterns, symptoms, checkins);
    expect(result.map(item => item.id)).toEqual(['mood', 'symptom', 'checkin-rhythm']);
    expect(result[0].detail).toContain('Good');
  });
  it('does not invent memories from sparse logs', () => expect(buildWellnessMemory(emptyPatterns, [], [])).toEqual([]));
});
