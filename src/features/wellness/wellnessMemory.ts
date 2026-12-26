import type { WellnessPatterns } from './wellnessPatterns';
import type { SymptomEntry } from '@/features/symptoms/symptomRepository';
import type { MoodCheckin } from './moodCheckinRepository';
import type { Mood } from './wellnessRepository';
import { SYMPTOM_LABELS } from '@/features/symptoms/symptomRepository';
export interface WellnessMemoryItem { id: string; title: string; detail: string; sampleSize: number; }
const moodLabels: Record<Mood, string> = { great: 'Great', good: 'Good', okay: 'Okay', low: 'Low', difficult: 'Difficult' };
/** Creates local descriptive observations from information the person chose to record. */
export function buildWellnessMemory(patterns: WellnessPatterns, symptoms: SymptomEntry[], checkins: MoodCheckin[]): WellnessMemoryItem[] {
  const memories: WellnessMemoryItem[] = [];
  const moodTotal = Object.values(patterns.moodCounts).reduce((sum, count) => sum + count, 0);
  if (patterns.mostLoggedMood && moodTotal >= 5) memories.push({ id: 'mood', title: 'Your most logged mood', detail: `${moodLabels[patterns.mostLoggedMood]} appears most often in your ${moodTotal} mood entries.`, sampleSize: moodTotal });
  const symptomCounts = new Map<string, number>();
  symptoms.forEach(entry => symptomCounts.set(entry.symptom, (symptomCounts.get(entry.symptom) ?? 0) + 1));
  const topSymptom = [...symptomCounts.entries()].sort((a, b) => b[1] - a[1])[0];
  if (topSymptom && topSymptom[1] >= 3) {
    const label = SYMPTOM_LABELS[topSymptom[0] as keyof typeof SYMPTOM_LABELS];
    memories.push({ id: 'symptom', title: 'Most recorded body note', detail: `${label} is the symptom you logged most often in this recent history (${topSymptom[1]} entries).`, sampleSize: topSymptom[1] });
  }
  if (patterns.periodComparisonAvailable && patterns.periodDayAverageEnergy !== null && patterns.nonPeriodDayAverageEnergy !== null) {
    const sampleSize = patterns.periodDayEnergySampleSize + patterns.nonPeriodDayEnergySampleSize;
    memories.push({ id: 'cycle-energy', title: 'Energy across your cycle', detail: `Your recorded energy averaged ${patterns.periodDayAverageEnergy}/5 on period days and ${patterns.nonPeriodDayAverageEnergy}/5 on other logged days. This describes entries; it is not a cause or prediction.`, sampleSize });
  }
  if (patterns.stressSleepComparisonAvailable && patterns.highStressSleepMinutes !== null && patterns.lowerStressSleepMinutes !== null) {
    const sampleSize = patterns.highStressSleepSampleSize + patterns.lowerStressSleepSampleSize;
    memories.push({ id: 'stress-sleep', title: 'Stress and sleep logs', detail: `You logged an average of ${(patterns.highStressSleepMinutes / 60).toFixed(1)} hours of sleep on higher-stress days and ${(patterns.lowerStressSleepMinutes / 60).toFixed(1)} hours on lower-stress days. These entries do not show that one causes the other.`, sampleSize });
  }
  const slots = new Map<string, number>();
  checkins.forEach(item => slots.set(item.slot, (slots.get(item.slot) ?? 0) + 1));
  const topSlot = [...slots.entries()].sort((a, b) => b[1] - a[1])[0];
  if (topSlot && topSlot[1] >= 5) memories.push({ id: 'checkin-rhythm', title: 'Your check-in rhythm', detail: `You have logged ${topSlot[1]} ${topSlot[0]} check-ins. This describes your logging pattern, not a health outcome.`, sampleSize: topSlot[1] });
  return memories;
}
