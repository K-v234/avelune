import type { SQLiteDatabase } from 'expo-sqlite';
import { listCycles, type CycleRecord } from '@/features/cycle/cycleRepository';
import { cycleIntervals } from '@/features/cycle/prediction';
import { listRecentSymptoms, SYMPTOM_LABELS, type SymptomEntry } from '@/features/symptoms/symptomRepository';
import { daysBetween } from '@/lib/date';

export function formatReport(cycles: CycleRecord[], symptoms: SymptomEntry[], today: string): string {
  const intervals = new Map(cycleIntervals(cycles).map(item => [item.start, item.days]));
  const periods = cycles.slice(0, 12).map(cycle => {
    const length = cycle.end_date ? `${daysBetween(cycle.start_date, cycle.end_date) + 1} days` : 'in progress';
    const interval = intervals.get(cycle.start_date);
    return `${cycle.start_date} to ${cycle.end_date ?? '-'} (${length})${interval ? `, next period after ${interval} days` : ''}`;
  });
  const logs = symptoms.slice(0, 60).map(item => `${item.date}: ${SYMPTOM_LABELS[item.symptom]} ${item.severity}/10${item.note ? ` - ${item.note}` : ''}`);
  return [
    `Avelune cycle summary, ${today}`,
    'Self-recorded information. Not a medical record or diagnosis.',
    '', 'PERIODS (latest first)', ...(periods.length ? periods : ['None recorded']),
    '', 'SYMPTOMS (latest first)', ...(logs.length ? logs : ['None recorded']),
  ].join('\n');
}

export async function buildReport(db: SQLiteDatabase, today: string): Promise<string> {
  const [cycles, symptoms] = await Promise.all([listCycles(db), listRecentSymptoms(db, 365)]);
  return formatReport(cycles, symptoms, today);
}
