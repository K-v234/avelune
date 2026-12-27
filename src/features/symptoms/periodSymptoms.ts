import type { CycleRecord } from '@/features/cycle/cycleRepository';
import type { Symptom, SymptomEntry } from './symptomRepository';

/** Most frequently logged symptoms on recorded period dates. */
export function topPeriodSymptoms(cycles: CycleRecord[], symptoms: SymptomEntry[]): { symptom: Symptom; days: number; severity: number }[] {
  const grouped = new Map<Symptom, number[]>();
  for (const item of symptoms) {
    if (!cycles.some(cycle => item.date >= cycle.start_date && item.date <= (cycle.end_date ?? item.date))) continue;
    grouped.set(item.symptom, [...(grouped.get(item.symptom) ?? []), item.severity]);
  }
  return [...grouped]
    .map(([symptom, values]) => ({ symptom, days: values.length, severity: Math.round(values.reduce((a, b) => a + b, 0) / values.length * 10) / 10 }))
    .sort((a, b) => b.days - a.days || b.severity - a.severity)
    .slice(0, 5);
}
