import { formatWater } from '@/design/preferences';
import type { SQLiteDatabase } from 'expo-sqlite';
import { listCycles } from '@/features/cycle/cycleRepository';
import { SYMPTOM_LABELS, type SymptomEntry } from '@/features/symptoms/symptomRepository';
import type { DailyWellness } from '@/features/wellness/wellnessRepository';

export const CATEGORIES = [
  { id: 'periods', label: 'Periods' },
  { id: 'symptoms', label: 'Symptoms' },
  { id: 'symptomNotes', label: 'Symptom notes' },
  { id: 'mood', label: 'Mood' },
  { id: 'body', label: 'Sleep, activity and water' },
] as const;
export type Category = typeof CATEGORIES[number]['id'];
/** Free text and mood are private: they are only included when chosen. */
export const DEFAULT_CATEGORIES: Category[] = ['periods', 'symptoms'];

export interface Section { title: string; lines: string[] }

export async function buildSummary(db: SQLiteDatabase, from: string, to: string, chosen: Category[]): Promise<Section[]> {
  if (from > to) throw new Error('The start date must be before the end date.');
  const [cycles, logged, days] = await Promise.all([
    listCycles(db),
    db.getAllAsync<SymptomEntry>('SELECT * FROM symptom_entries WHERE date BETWEEN ? AND ? ORDER BY date DESC, id DESC', from, to),
    db.getAllAsync<DailyWellness>('SELECT * FROM daily_wellness WHERE date BETWEEN ? AND ? ORDER BY date DESC', from, to),
  ]);
  const sections: Section[] = [];
  const add = (title: string, lines: string[]) => sections.push({ title, lines: lines.length ? lines : ['Nothing recorded in this range'] });
  if (chosen.includes('periods')) {
    add('Periods', cycles.filter(item => item.start_date <= to && (item.end_date ?? item.start_date) >= from)
      .map(item => `${item.start_date} to ${item.end_date ?? 'end not recorded'}`));
  }
  if (chosen.includes('symptoms')) {
    add('Symptoms', logged.map(item => `${item.date}: ${SYMPTOM_LABELS[item.symptom]} ${item.severity}/10${chosen.includes('symptomNotes') && item.note ? ` - ${item.note}` : ''}`));
  }
  if (chosen.includes('mood')) add('Mood', days.filter(item => item.mood).map(item => `${item.date}: ${item.mood}`));
  if (chosen.includes('body')) {
    add('Sleep, activity and water', days.map(item => [
      `${item.date}:`,
      item.sleep_minutes != null ? `sleep ${(item.sleep_minutes / 60).toFixed(1)} h` : null,
      item.activity_minutes != null ? `activity ${item.activity_minutes} min` : null,
      item.water_ml ? `water ${formatWater(item.water_ml)}` : null,
    ].filter(Boolean).join(' ')).filter(line => !line.endsWith(':')));
  }
  return sections;
}

const escape = (text: string) => text.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);

export function summaryHtml(sections: Section[], from: string, to: string): string {
  return `<html><head><meta charset="utf-8"><style>body{font-family:sans-serif;padding:24px;color:#1d1830}h1{font-size:20px}h2{font-size:15px;margin-top:20px}p{font-size:12px;margin:3px 0}</style></head><body>
<h1>Avelune summary, ${escape(from)} to ${escape(to)}</h1><p>Self-recorded information. Not a medical record or diagnosis.</p>
${sections.map(section => `<h2>${escape(section.title)}</h2>${section.lines.map(line => `<p>${escape(line)}</p>`).join('')}`).join('')}
</body></html>`;
}
