import { reliefSummary } from '@/features/keepsakes/dates';
import { listKeepsakes } from '@/features/keepsakes/keepsakeRepository';
import { LargeTitle } from '@/components/List';
import { Text } from '@/components/Type';
import { formatWater, fromMillilitres, preferences } from '@/design/preferences';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card } from '@/components/Card';
import { Segments } from '@/components/Screen';
import { FadeIn } from '@/components/Motion';
import { formatDate } from '@/components/DateField';
import { cycleIntervals } from '@/features/cycle/prediction';
import { topPeriodSymptoms } from '@/features/symptoms/periodSymptoms';
import { colors, spacing } from '@/constants/theme';
import { listWellness, type DailyWellness } from '@/features/wellness/wellnessRepository';
import { buildWellnessChanges, buildWellnessPatterns } from '@/features/wellness/wellnessPatterns';
import { buildWellnessMemory } from '@/features/wellness/wellnessMemory';
import { listRecentSymptoms, type SymptomEntry, SYMPTOM_LABELS } from '@/features/symptoms/symptomRepository';
import { Bars, Empty, Panel } from '@/features/insights/Charts';
import { countBy, moodBySleep, variability, weekly } from '@/features/insights/analytics';
import { ReplayCard } from '@/features/insights/ReplayCard';
import { DoctorSummaryCard } from '@/features/report/DoctorSummaryCard';
import { cycleHistory, cycleStats } from '@/features/cycle/analysis';
import { regionLabel } from '@/features/symptoms/bodyRegions';
import { getSetting, setSetting } from '@/features/settings/settingsRepository';
import { listSleepQuality } from '@/features/trackers/trackerRepository';
import { toLocalDate, addDays } from '@/lib/date';
import { listRecentMeals, type MealEntry } from '@/features/wellness/mealRepository';
import { listCycles, listPeriodDays, type CycleRecord, type PeriodDayRecord } from '@/features/cycle/cycleRepository';
import { listRecentMoodCheckins, type MoodCheckin } from '@/features/wellness/moodCheckinRepository';

const moodLabels: Record<string, string> = { great: 'Great', good: 'Good', okay: 'Okay', low: 'Low', difficult: 'Difficult' };
const MEMORY_VERSION = '1';
const moodScore: Record<string, number> = { difficult: 1, low: 2, okay: 3, good: 4, great: 5 };
const slotOrder: Record<string, number> = { morning: 0, afternoon: 1, evening: 2, night: 3 };

function combineDailyRecords(wellness: DailyWellness[], checkins: MoodCheckin[]): DailyWellness[] {
  const byDate = new Map<string, DailyWellness>(wellness.map(record => [record.date, { ...record }]));
  const grouped = new Map<string, MoodCheckin[]>();
  for (const checkin of checkins) {
    const rows = grouped.get(checkin.date) ?? [];
    rows.push(checkin);
    grouped.set(checkin.date, rows);
  }

  for (const [date, rows] of grouped) {
    rows.sort((a, b) => slotOrder[a.slot] - slotOrder[b.slot]);
    const latest = rows[rows.length - 1];
    const record = byDate.get(date) ?? {
      date, mood: null, energy: null, stress: null, water_ml: 0,
      sleep_minutes: null, activity_minutes: null, note: null,
      created_at: latest.created_at, updated_at: latest.updated_at,
    };
    // One row per calendar day keeps repeated check-ins from inflating daily averages.
    record.mood = latest.mood;
    const energies = rows.map(row => row.energy).filter((value): value is number => value !== null);
    const stresses = rows.map(row => row.stress).filter((value): value is number => value !== null);
    if (record.energy === null && energies.length) {
      record.energy = Number((energies.reduce((sum, value) => sum + value, 0) / energies.length).toFixed(1));
    }
    if (record.stress === null && stresses.length) {
      record.stress = Number((stresses.reduce((sum, value) => sum + value, 0) / stresses.length).toFixed(1));
    }
    if (!record.note) record.note = latest.note;
    if (latest.updated_at > record.updated_at) record.updated_at = latest.updated_at;
    byDate.set(date, record);
  }
  return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
}

export default function InsightsScreen() {
  const db = useSQLiteContext();
  const [wellness, setWellness] = useState<DailyWellness[]>([]);
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [symptoms, setSymptoms] = useState<SymptomEntry[]>([]);
  const [checkins, setCheckins] = useState<MoodCheckin[]>([]);
  const [cycles, setCycles] = useState<CycleRecord[]>([]);
  const [periodDaysByCycle, setPeriodDaysByCycle] = useState<Record<number, PeriodDayRecord[]>>({});
  const [loading, setLoading] = useState(true);
  const [hidden, setHidden] = useState<string[]>([]);
  const [nights, setNights] = useState<{ date: string; value: number }[]>([]);

  const refresh = useCallback(async () => {
    try {
      const [dailyRows, recentMeals, cycleRows, symptomRows, moodRows] = await Promise.all([
        listWellness(db, 365),
        listRecentMeals(db, 20),
        listCycles(db),
        listRecentSymptoms(db, 365),
        listRecentMoodCheckins(db, 1500),
      ]);
      const periodEntries = await Promise.all(cycleRows.map(async cycle => [cycle.id, await listPeriodDays(db, cycle.id)] as const));
      setWellness(dailyRows);
      setMeals(recentMeals);
      setCycles(cycleRows);
      setSymptoms(symptomRows);
      setCheckins(moodRows);
      setPeriodDaysByCycle(Object.fromEntries(periodEntries));
      const saved = await getSetting(db, 'hidden_memories');
      setHidden(saved ? saved.split(',') : []);
      setNights(await listSleepQuality(db));
    } catch {
      Alert.alert('Could not load', 'Your private wellness history could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [db]);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const today = toLocalDate(new Date());
  const dailyRecords = useMemo(() => combineDailyRecords(wellness, checkins), [wellness, checkins]);
  const recentRecords = useMemo(
    () => dailyRecords.filter(record => record.date >= addDays(today, -29) && record.date <= today),
    [dailyRecords, today],
  );
  const patterns = useMemo(
    () => buildWellnessPatterns(recentRecords, Object.values(periodDaysByCycle).flat().map(day => day.date)),
    [recentRecords, periodDaysByCycle],
  );
  const changes = useMemo(() => buildWellnessChanges(dailyRecords, today), [dailyRecords, today]);
  const memories = useMemo(
    () => buildWellnessMemory(
      patterns,
      symptoms.filter(item => item.date >= addDays(today, -89)),
      checkins.filter(item => item.date >= addDays(today, -89)),
    ),
    [patterns, symptoms, checkins, today],
  );

  const intervals = cycleIntervals(cycles).slice(-8);
  const periodSymptoms = topPeriodSymptoms(cycles, symptoms);
  const history = cycleHistory(cycles);
  const stats = cycleStats(history);
  const spread = variability(history.map(row => row.cycleDays).filter((days): days is number => days !== null && days >= 15 && days <= 60));
  const series = (pick: (row: DailyWellness) => number | null) => dailyRecords.flatMap(row => {
    const value = pick(row);
    return value === null ? [] : [{ date: row.date, value }];
  });
  const moodWeeks = weekly(series(row => row.mood ? moodScore[row.mood] : null), today, 'average');
  const sleepWeeks = weekly(series(row => row.sleep_minutes === null ? null : row.sleep_minutes / 60), today, 'average');
  const qualityWeeks = weekly(nights, today, 'average');
  const energyWeeks = weekly(series(row => row.energy), today, 'average');
  const waterWeeks = weekly(series(row => row.water_ml || null), today, 'total');
  const activityWeeks = weekly(series(row => row.activity_minutes), today, 'total');
  const sleepMood = moodBySleep(dailyRecords.map(row => ({ sleep: row.sleep_minutes, mood: row.mood ? moodScore[row.mood] : null })));
  const [relief, setRelief] = useState<ReturnType<typeof reliefSummary>>([]);
  useFocusEffect(useCallback(() => { listKeepsakes(db, 'relief').then(rows => setRelief(reliefSummary(rows))).catch(() => undefined); }, [db]));
  const shownMemories = memories.filter(memory => !hidden.includes(memory.id));

  async function saveHidden(next: string[]) {
    try {
      await setSetting(db, 'hidden_memories', next.join(','));
      setHidden(next);
    } catch { Alert.alert('Could not save', 'Please try again.'); }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 36, gap: 16 }}>
        <LargeTitle title="My Body, My Patterns" />
        {loading ? <Card><Text style={{ color: colors.muted }}>Loading your history…</Text></Card> : (
          <Segments sections={[
            { id: 'overview', label: 'Overview', content: <>
            <FadeIn delay={100}>
              <Card style={{ backgroundColor: colors.lilac, gap: 12, borderColor: colors.plum }}>
                <Text style={{ color: colors.blush, fontWeight: '800', fontSize: 12, letterSpacing: 1 }}>LAST 30 DAYS</Text>
                <View style={{ flexDirection: 'row' }}>
                  {[
                    { value: patterns.entries, label: 'recorded days' },
                    { value: checkins.length, label: 'check-ins' },
                    { value: meals.length, label: 'recent meals' },
                  ].map(stat => (
                    <View key={stat.label} style={{ flex: 1, alignItems: 'center' }}>
                      <Text style={{ color: colors.ink, fontSize: 36, fontWeight: '800' }}>{stat.value}</Text>
                      <Text style={{ color: colors.inkSoft, fontSize: 11 }}>{stat.label}</Text>
                    </View>
                  ))}
                </View>
              </Card>
            </FadeIn>
            <Card style={{ gap: 9 }}>
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Wellness Memory</Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>On-device, descriptive observations from your own recent logs. These are not medical conclusions.</Text>
              {shownMemories.length ? shownMemories.map(memory => (
                <View key={memory.id} style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 9, gap: 3 }}>
                  <Text style={{ color: colors.ink, fontWeight: '700' }}>{memory.title}</Text>
                  <Text style={{ color: colors.inkSoft, fontSize: 12, lineHeight: 18 }}>{memory.detail}</Text>
                  <Text style={{ color: colors.muted, fontSize: 10 }}>Based on {memory.sampleSize} logged observation(s) · {memory.id === 'mood' || memory.id === 'cycle-energy' || memory.id === 'stress-sleep' ? 'last 30' : 'last 90'} days · method {MEMORY_VERSION} · seen {today}</Text>
                  <Pressable hitSlop={6} accessibilityRole="button" onPress={() => saveHidden([...hidden, memory.id])} style={{ minHeight: 48, justifyContent: 'center' }}><Text style={{ color: colors.blush, fontSize: 12 }}>Not useful, hide this</Text></Pressable>
                </View>
              )) : <Text style={{ color: colors.muted, fontSize: 13 }}>Your personal observations will appear when there are enough recorded entries to support a useful summary.</Text>}
              {hidden.length ? <Pressable hitSlop={6} accessibilityRole="button" onPress={() => saveHidden([])} style={{ minHeight: 48, justifyContent: 'center' }}><Text style={{ color: colors.plum, fontSize: 12 }}>Show {hidden.length} hidden observation(s)</Text></Pressable> : null}
            </Card>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {[
                { icon: '💧', label: 'Average logged water', value: patterns.averageWaterMl === null ? '—' : formatWater(patterns.averageWaterMl) },
                { icon: '🌙', label: 'Average logged sleep', value: patterns.averageSleepMinutes === null ? '—' : (patterns.averageSleepMinutes / 60).toFixed(1) + ' hrs' },
                { icon: '⚡', label: 'Average energy', value: patterns.averageEnergy === null ? '—' : patterns.averageEnergy + ' / 5' },
                { icon: '🌿', label: 'Average stress', value: patterns.averageStress === null ? '—' : patterns.averageStress + ' / 5' },
              ].map(item => <Card key={item.label} style={{ flexGrow: 1, flexBasis: '44%', gap: 5 }}>
                <Text style={{ fontSize: 20 }}>{item.icon}</Text>
                <Text style={{ color: colors.muted, fontSize: 11 }}>{item.label}</Text>
                <Text style={{ color: colors.ink, fontSize: 20, fontWeight: '700' }}>{item.value}</Text>
              </Card>)}
            </View>
            <Card style={{ gap: 9 }}>
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>What changed?</Text>
              <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>Last 30 calendar days compared with the previous 30 days. A comparison appears only when each window has at least three recorded values.</Text>
              {([
                { label: 'Energy', change: changes.energy, suffix: ' / 5' },
                { label: 'Stress', change: changes.stress, suffix: ' / 5' },
                { label: 'Sleep', change: changes.sleepMinutes, suffix: ' min' },
                { label: 'Activity', change: changes.activityMinutes, suffix: ' min' },
                { label: 'Water', change: changes.waterMl && { current: fromMillilitres(changes.waterMl.current), difference: fromMillilitres(changes.waterMl.difference) }, suffix: preferences().waterUnit === 'ml' ? ' ml' : ' fl oz' },
              ]).filter(item => item.change !== null).map(item => {
                const change = item.change!;
                const sign = change.difference > 0 ? '+' : '';
                return (
                  <View key={item.label} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingVertical: 5 }}>
                    <Text style={{ color: colors.ink, fontSize: 13 }}>{item.label}</Text>
                    <Text style={{ color: colors.plum, fontSize: 13, fontWeight: '700' }}>{sign}{change.difference}{item.suffix} · now {change.current}{item.suffix}</Text>
                  </View>
                );
              })}
              {!changes.energy && !changes.stress && !changes.sleepMinutes && !changes.activityMinutes && !changes.waterMl
                ? <Text style={{ color: colors.muted, fontSize: 13 }}>Keep recording your own values. There are not yet enough entries in both 30-day windows to compare them fairly.</Text>
                : null}
            </Card>
            </> },
            { id: 'cycles', label: 'Cycle', content: <>
            <Panel title="Cycle summary">
              {stats.endedPeriods || stats.measuredCycles ? <>
                <Text style={{ color: colors.inkSoft }}>Average cycle: {stats.averageCycle ?? 'needs two measured cycles'}{stats.averageCycle ? ' days' : ''}</Text>
                <Text style={{ color: colors.inkSoft }}>Average period: {stats.averagePeriod ?? 'no end dates yet'}{stats.averagePeriod ? ' days' : ''}</Text>
                <Text style={{ color: colors.inkSoft }}>Variation: {spread === null ? 'needs three measured cycles' : `${spread} days between shortest and longest`}</Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>Data: {stats.measuredCycles} measured cycle(s), {stats.endedPeriods} of {cycles.length} period(s) with an end date.</Text>
              </> : <Empty text="Log a period to start your cycle summary." />}
            </Panel>
            <Card style={{ gap: 9 }}>
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Cycle lengths</Text>
              {intervals.length ? (
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 150 }}>
                  {intervals.map(item => (
                    <View key={item.start} accessible accessibilityLabel={`Cycle from ${formatDate(item.start)}: ${item.days} days`} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
                      <Text style={{ color: colors.ink, fontSize: 12, fontWeight: '700' }}>{item.days}</Text>
                      <View style={{ width: '70%', maxWidth: 34, height: item.days * 1.7, borderRadius: 10, backgroundColor: colors.plum }} />
                      <Text style={{ color: colors.muted, fontSize: 10 }}>{item.start.slice(5)}</Text>
                    </View>
                  ))}
                </View>
              ) : <Text style={{ color: colors.muted, fontSize: 13 }}>Log two periods to see how your cycle length changes.</Text>}
            </Card>
            <Card style={{ gap: 9 }}>
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Cycle-day energy</Text>
              {patterns.periodComparisonAvailable
                ? <Text style={{ color: colors.inkSoft, fontSize: 13 }}>Average recorded energy on logged period days: {patterns.periodDayAverageEnergy}/5. On other logged days: {patterns.nonPeriodDayAverageEnergy}/5. This is a personal description, not a prediction.</Text>
                : <Text style={{ color: colors.muted, fontSize: 13 }}>This comparison appears after at least three different logged days in each group.</Text>}
            </Card>
            <Card style={{ gap: 9 }}>
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Symptoms during your period</Text>
              {periodSymptoms.length ? periodSymptoms.map(item => (
                <Text key={item.symptom} style={{ color: colors.inkSoft }}>{SYMPTOM_LABELS[item.symptom]} · {item.days} day(s), average {item.severity}/10</Text>
              )) : <Text style={{ color: colors.muted, fontSize: 13 }}>Symptoms logged on period days will be ranked here.</Text>}
            </Card>
            <ReplayCard cycles={cycles} periodDays={periodDaysByCycle} symptoms={symptoms} checkins={checkins} wellness={wellness} today={today} />
            </> },
            { id: 'feelings', label: 'Feel', content: <>
            <Card style={{ gap: 9 }}>
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Mood overview</Text>
              {patterns.mostLoggedMood ? <Text style={{ color: colors.inkSoft, fontSize: 13 }}>Most frequently logged: {moodLabels[patterns.mostLoggedMood]}.</Text> : <Text style={{ color: colors.muted, fontSize: 13 }}>No mood entries yet.</Text>}
              {(['great', 'good', 'okay', 'low', 'difficult'] as const).map(mood => (
                <View key={mood} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 }}>
                  <Text style={{ color: colors.ink }}>{moodLabels[mood]}</Text>
                  <Text style={{ color: colors.plum, fontWeight: '700' }}>{patterns.moodCounts[mood]}</Text>
                </View>
              ))}
            </Card>
            <Panel title="What helped" hint="From your own ratings under Mine, Relief.">
              {relief.length ? <Bars rows={relief.map(item => ({ label: item.title, value: item.helped }))} max={Math.max(...relief.map(item => item.tried))} /> : <Empty text="Rate something you tried to see it here." />}
            </Panel>
            <Panel title="Sleep and mood" hint="Two things moving together does not mean one causes the other.">
              {sleepMood ? <Bars max={5} rows={[{ label: '7 h or more', value: sleepMood.long }, { label: 'Under 7 h', value: sleepMood.short }]} /> : <Empty text="Needs at least three days of each, with both sleep and mood recorded." />}
            </Panel>
            <Panel title="Mood by week" hint="Average of your recorded moods: 1 difficult, 5 great.">
              {moodWeeks.length ? <Bars max={5} rows={moodWeeks.map(week => ({ label: week.start.slice(5), value: week.value }))} /> : <Empty text="Record a mood to see how it changes." />}
            </Panel>
            <Panel title="How often you logged each symptom">
              {symptoms.length ? <Bars rows={countBy(symptoms, item => SYMPTOM_LABELS[item.symptom]).map(([label, value]) => ({ label, value }))} /> : <Empty text="No symptoms recorded yet." />}
            </Panel>
            <Panel title="Where you felt it">
              {symptoms.some(item => item.location) ? <Bars rows={countBy(symptoms, item => regionLabel(item.location ?? null)).map(([label, value]) => ({ label, value }))} /> : <Empty text="Mark a place on the body map in Track to see it here." />}
            </Panel>
            <Panel title="Symptom severity by week">
              {symptoms.length ? <Bars max={10} rows={weekly(symptoms.map(item => ({ date: item.date, value: item.severity })), today, 'average').map(week => ({ label: week.start.slice(5), value: week.value }))} /> : <Empty text="Severity appears once you record symptoms." />}
            </Panel>
            <Card style={{ gap: 9 }}>
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Recent body journal</Text>
              {symptoms.length ? symptoms.slice(0, 14).map(item => (
                <View key={item.id} style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8, gap: 3 }}>
                  <Text style={{ color: colors.plum, fontSize: 11, fontWeight: '700' }}>{item.date} · {SYMPTOM_LABELS[item.symptom]} · {item.severity}/10</Text>
                  {item.note ? <Text style={{ color: colors.ink, fontSize: 12 }}>{item.note}</Text> : null}
                </View>
              )) : <Text style={{ color: colors.muted, fontSize: 13 }}>Symptoms you record in Track will appear here.</Text>}
            </Card>
            <Card style={{ gap: 9 }}>
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Recent Smart Check-ins</Text>
              {checkins.length ? checkins.slice(0, 16).map(entry => (
                <View key={entry.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 7, gap: 3 }}>
                  <Text style={{ color: colors.ink, fontWeight: '700' }}>{entry.date} · {entry.slot.toUpperCase()}</Text>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>{moodLabels[entry.mood]}{entry.energy !== null ? ' · Energy ' + entry.energy + '/5' : ''}{entry.stress !== null ? ' · Stress ' + entry.stress + '/5' : ''}</Text>
                  {entry.note ? <Text style={{ color: colors.inkSoft, fontSize: 12 }}>{entry.note}</Text> : null}
                </View>
              )) : <Text style={{ color: colors.muted, fontSize: 13 }}>Your four daily check-ins will appear here after you start recording them.</Text>}
            </Card>
            </> },
            { id: 'bodylogs', label: 'Body', content: <>
            <Panel title="Sleep by week" hint="Average hours on the nights you recorded.">
              {sleepWeeks.length ? <Bars unit=" h" rows={sleepWeeks.map(week => ({ label: week.start.slice(5), value: week.value }))} /> : <Empty text="No sleep recorded in the last 8 weeks." />}
            </Panel>
            <Panel title="Sleep quality by week" hint="From 1 poor to 5 great.">
              {qualityWeeks.length ? <Bars max={5} unit="" rows={qualityWeeks.map(week => ({ label: week.start.slice(5), value: week.value }))} /> : <Empty text="Rate a night in Track to see quality." />}
            </Panel>
            <Panel title="Energy by week" hint="Average of recorded energy, out of 5.">
              {energyWeeks.length ? <Bars max={5} unit="" rows={energyWeeks.map(week => ({ label: week.start.slice(5), value: week.value }))} /> : <Empty text="No energy recorded in the last 8 weeks." />}
            </Panel>
            <Panel title="Water by week" hint="Total of what you logged each week.">
              {waterWeeks.length ? <Bars unit={preferences().waterUnit === 'ml' ? ' ml' : ' fl oz'} rows={waterWeeks.map(week => ({ label: week.start.slice(5), value: fromMillilitres(week.value) }))} /> : <Empty text="No water logged in the last 8 weeks." />}
            </Panel>
            <Panel title="Activity by week" hint="Total minutes you logged each week.">
              {activityWeeks.length ? <Bars unit=" min" rows={activityWeeks.map(week => ({ label: week.start.slice(5), value: week.value }))} /> : <Empty text="No activity logged in the last 8 weeks." />}
            </Panel>
            <Card style={{ gap: 9 }}>
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Recent meals</Text>
              {meals.length ? meals.map(meal => (
                <View key={meal.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 7, gap: 3 }}>
                  <Text style={{ color: colors.plum, fontSize: 11, fontWeight: '700' }}>{meal.date} · {meal.meal_type.toUpperCase()}</Text>
                  <Text style={{ color: colors.ink, fontSize: 13 }}>{meal.description}</Text>
                </View>
              )) : <Text style={{ color: colors.muted, fontSize: 13 }}>Meal entries you add in Track will appear here.</Text>}
            </Card>
            <Card style={{ gap: 9 }}>
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Daily wellness history</Text>
              {wellness.slice(0, 14).map(record => (
                <View key={record.date} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line, gap: 4 }}>
                  <Text style={{ color: colors.ink, fontWeight: '700' }}>{record.date}</Text>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>{formatWater(record.water_ml)} water{record.sleep_minutes !== null ? ' · ' + (record.sleep_minutes / 60).toFixed(1) + ' hrs sleep' : ''}{record.activity_minutes !== null ? ' · ' + record.activity_minutes + ' min activity' : ''}</Text>
                  {record.note ? <Text style={{ color: colors.inkSoft, fontSize: 12 }}>{record.note}</Text> : null}
                </View>
              ))}
            </Card>
            </> },
            { id: 'summary', label: 'Doctor', content: <DoctorSummaryCard /> },
          ]} />
        )}
        <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 17 }}>Only recorded values are summarized. Missing days are not treated as zero. Comparisons are shown only when there are enough observations and are not medical conclusions.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
