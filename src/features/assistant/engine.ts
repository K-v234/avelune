import { formatWater } from '@/design/preferences';
import { buildForecast } from '@/features/cycle/prediction';
import type { CycleRecord } from '@/features/cycle/cycleRepository';
import { cycleHistory, cycleStats } from '@/features/cycle/analysis';
import { SYMPTOM_LABELS, type SymptomEntry } from '@/features/symptoms/symptomRepository';
import type { DailyWellness } from '@/features/wellness/wellnessRepository';

/** Answers are rules plus her own records. There is no language model, and nothing leaves the phone. */
export const SCOPES = [
  { id: 'cycle', label: 'Cycle' },
  { id: 'symptoms', label: 'Symptoms' },
  { id: 'wellness', label: 'Mood, sleep and water' },
] as const;
export type Scope = typeof SCOPES[number]['id'];

export interface Records { cycles: CycleRecord[]; symptoms: SymptomEntry[]; wellness: DailyWellness[] }
export interface Answer { text: string; evidence: string[]; needs?: Scope; private?: boolean }

export const PROMPTS: Record<string, string[]> = {
  '/': ['When is my next period?', 'What did I record lately?', 'What can you do?'],
  '/cycle': ['Explain cycle phases', 'How is the estimate made?', 'How long are my cycles?'],
  '/track': ['What does severity mean?', 'What can I track?', 'Is my journal private?'],
  '/insights': ['Which symptom do I log most?', 'How have I been sleeping?', 'Can you tell what causes it?'],
  '/profile': ['How do I back up?', 'How do I lock the app?', 'How do I delete my data?'],
};

const say = (text: string, evidence: string[] = []): Answer => ({ text, evidence });
const need = (scope: Scope): Answer => ({ text: `To answer that I need to read your ${SCOPES.find(item => item.id === scope)!.label.toLowerCase()} records. Turn it on above and ask again.`, evidence: [], needs: scope });

export function answer(question: string, records: Records, allowed: Scope[], today: string): Answer {
  const q = question.toLowerCase();
  const has = (pattern: RegExp) => pattern.test(q);

  // Safety comes before every other rule.
  if (has(/suicid|kill myself|self.?harm|hurt(ing)? myself|want to die|end my life/)) {
    return { text: 'I am really glad you said something. Please do not stay alone with this. Call Tele-MANAS on 14416 (free, India) or 112 if you are in immediate danger, and tell someone you trust right now.', evidence: [], private: true };
  }
  if (has(/faint|passed out|soaking|very heavy|severe|unbearable|fever|worst pain/)) {
    return say('That can need medical care soon. Please contact a doctor today, or call 112 if you faint, are soaking a pad every hour or two, or the pain is sudden and severe. I cannot assess symptoms.');
  }
  if (has(/pregnan|contracept|birth control|safe days?|ovulat|fertil/)) {
    return say('This app cannot detect ovulation or pregnancy, and its dates must not be used to prevent or plan one. A test or a doctor can answer that properly.');
  }
  if (has(/medicine|tablet|pill|dose|ibuprofen|paracetamol|meftal|painkiller/)) {
    return say('I cannot advise on medicines or doses. Please ask a doctor or pharmacist, and read the label.');
  }
  if (has(/cause|why (do|am|is)|diagnos|pcos|endometri|normal for me/)) {
    return say('I can show what you recorded, but I cannot tell what causes it or diagnose anything. Two things appearing together does not mean one causes the other. A doctor summary under Insights can help that conversation.');
  }

  if (has(/journal|private|privacy|who can see|offline|internet/)) return say('Everything stays in an encrypted database on this phone, and the app has no internet permission. I never read your journal or love notes.');
  if (has(/back ?up|restore/)) return say('Open You, then Privacy. There you can create an encrypted backup with a passphrase, or restore one.');
  if (has(/lock|fingerprint/)) return say('Open You, then Privacy, and turn on App lock.');
  if (has(/delete|erase/)) return say('Open You, then Privacy, and choose to delete all personal data. It cannot be undone, so make a backup first if unsure.');
  if (has(/remind|notification/)) return say('Open You, then Reminders.');
  if (has(/theme|light mode|dark mode/)) return say('Open You, then For me, to change the look.');
  if (has(/severity/)) return say('Severity is your own rating from 1, barely there, to 10, the worst. It is only compared with your other ratings.');
  if (has(/what can i track|tracker|how do i log/)) return say('In Track you can record your period and flow, moods, symptoms with a place on the body, meals, water, sleep, activity and a private journal.');
  if (has(/phase/)) return say('A cycle runs from the first day of one period to the day before the next: period, follicular, ovulation, then luteal. Lengths differ between people and months.');
  if (has(/estimate|predict|accura|calculat/)) return say('The next period is estimated from your recent start dates, giving recent cycles more weight and skipping unusual gaps. With no history it assumes 28 days. It is a calendar estimate, not a measurement.');

  if (has(/next period|when.*period|due|cycle|period/)) {
    if (!allowed.includes('cycle')) return need('cycle');
    const forecast = buildForecast(records.cycles, today);
    if (!forecast) return say('There are no periods recorded yet. Log one under Track and I can estimate.');
    const stats = cycleStats(cycleHistory(records.cycles));
    const basis = records.cycles.slice(0, 6).map(item => `Period started ${item.start_date}`);
    if (has(/how long|length|average/)) {
      return say(stats.averageCycle ? `Your measured cycles average ${stats.averageCycle} days, from ${stats.shortest} to ${stats.longest}.` : 'I need at least three recorded period starts to average your cycles.', basis);
    }
    const assumed = forecast.basedOn === 0 ? ' This assumes a 28-day cycle, because there is not enough history yet.' : '';
    return say(forecast.lateDays > 0
      ? `The estimate was ${forecast.nextStart}, so it is ${forecast.lateDays} day(s) past. Cycles shift for many reasons.${assumed}`
      : `Your next period is estimated around ${forecast.nextStart}, give or take ${forecast.spread} day(s).${assumed}`, basis);
  }
  if (has(/symptom|cramp|headache|bloat|pain|log most/)) {
    if (!allowed.includes('symptoms')) return need('symptoms');
    const recent = records.symptoms.slice(0, 90);
    if (!recent.length) return say('No symptoms are recorded yet.');
    const counts = new Map<SymptomEntry['symptom'], number>();
    recent.forEach(item => counts.set(item.symptom, (counts.get(item.symptom) ?? 0) + 1));
    const [top, count] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    return say(`In your last ${recent.length} symptom entries, ${SYMPTOM_LABELS[top].toLowerCase()} appears most, ${count} time(s).`,
      recent.filter(item => item.symptom === top).slice(0, 6).map(item => `${item.date}: ${SYMPTOM_LABELS[top]} ${item.severity}/10`));
  }
  if (has(/sleep|mood|water|energy|feel|record|lately|week/)) {
    if (!allowed.includes('wellness')) return need('wellness');
    const days = records.wellness.slice(0, 7);
    if (!days.length) return say('Nothing is recorded yet. A quick mood on Today is a good start.');
    const nights = days.filter(item => item.sleep_minutes != null);
    const average = nights.length ? ` You slept ${(nights.reduce((sum, item) => sum + item.sleep_minutes!, 0) / nights.length / 60).toFixed(1)} hours on average over ${nights.length} recorded night(s).` : ' No sleep is recorded in them.';
    return say(`Here are your latest ${days.length} recorded day(s).${average}`, days.map(item => [
      `${item.date}:`, item.mood, item.sleep_minutes != null ? `${(item.sleep_minutes / 60).toFixed(1)} h sleep` : null, item.water_ml ? formatWater(item.water_ml) : null,
    ].filter(Boolean).join(' ')));
  }
  return say('I can explain your cycle estimate and phases, look up what you recorded, and help you find settings. I am a set of rules on this phone, not a chatbot, so try one of the suggestions.');
}

export const keepable = <T extends { private?: boolean }>(turns: T[]) => turns.filter(turn => !turn.private);

/** A warmer opening for everyday answers; safety messages are never reworded. */
export function withTone(reply: Answer, tone: 'brief' | 'warm'): string {
  return tone === 'warm' && reply.evidence.length ? `Here is what you've noted, gently: ${reply.text}` : reply.text;
}
