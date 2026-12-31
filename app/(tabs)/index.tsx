import { GlassInput } from '@/components/Glass';
import { MilestoneCard } from '@/features/milestones/MilestoneCard';
import { Text } from '@/components/Type';
import { formatWater, usePreferences } from '@/design/preferences';
import { getDisplayName } from '@/features/settings/profileRepository';
import { Fragment, useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { CustomiseCard } from '@/features/today/CustomiseCard';
import { greeting, promptFor, ritualFor } from '@/features/today/daily';
import { ACTIONS, DEFAULT_LAYOUT, dismissRitual, loadLayout, METRICS, ritualDismissed, saveLayout, type ActionId, type MetricId, type SectionId, type TodayLayout } from '@/features/today/layout';
import { listRecentSymptoms, listSymptomsForDate, SYMPTOM_LABELS, type SymptomEntry } from '@/features/symptoms/symptomRepository';
import { listRecentMeals, type MealEntry } from '@/features/wellness/mealRepository';
import { BreathingCard } from '@/components/BreathingCard';
import { Glow } from '@/components/Glow';
import { FadeIn } from '@/components/Motion';
import { CareCard } from '@/features/care/CareCard';
import { listNotes, pickNote, type LoveNote } from '@/features/notes/notes';
import { NoteReveal } from '@/features/notes/NoteReveal';
import { QuickLogCard } from '@/features/wellness/QuickLogCard';
import { formatDate } from '@/components/DateField';
import { CycleRing } from '@/features/cycle/CycleRing';
import { buildForecast, PHASE_INFO } from '@/features/cycle/prediction';
import { getFlag } from '@/features/lock/settings';
import { syncPeriodAlert } from '@/features/reminders/notificationService';
import { colors, headingFont, spacing } from '@/constants/theme';
import { listCycles, type CycleRecord } from '@/features/cycle/cycleRepository';
import { getWellnessForDate, saveWellness, type DailyWellness } from '@/features/wellness/wellnessRepository';
import { listMoodCheckinsForDate, type MoodCheckin } from '@/features/wellness/moodCheckinRepository';
import { toLocalDate, type LocalDate } from '@/lib/date';

const moodLabels: Record<string, string> = {
  great: 'Great', good: 'Good', okay: 'Okay', low: 'Low', difficult: 'Difficult',
};

export default function TodayScreen() {
  const db = useSQLiteContext();
  const [cycles, setCycles] = useState<CycleRecord[]>([]);
  const [wellness, setWellness] = useState<DailyWellness | null>(null);
  const [moodCheckins, setMoodCheckins] = useState<MoodCheckin[]>([]);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<LoveNote[]>([]);
  const [layout, setLayout] = useState<TodayLayout>(DEFAULT_LAYOUT);
  const [ritualDone, setRitualDone] = useState(false);
  const [symptoms, setSymptoms] = useState<SymptomEntry[]>([]);
  const [recentSymptoms, setRecentSymptoms] = useState<SymptomEntry[]>([]);
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [reflection, setReflection] = useState('');
  const today = toLocalDate(new Date());
  const { gentle } = usePreferences();

  const refresh = useCallback(async () => {
    try {
      const [profile, cycleRecords, dailyRecord, checkins] = await Promise.all([
        getDisplayName(db),
        listCycles(db),
        getWellnessForDate(db, today as LocalDate),
        listMoodCheckinsForDate(db, today),
      ]);
      setDisplayName(profile?.trim() || null);
      setCycles(cycleRecords);
      setWellness(dailyRecord);
      setMoodCheckins(checkins);
      setNotes(await listNotes(db));
      setLayout(await loadLayout(db));
      setRitualDone(await ritualDismissed(db, today));
      setSymptoms(await listSymptomsForDate(db, today));
      setRecentSymptoms(await listRecentSymptoms(db, 3));
      setMeals(await listRecentMeals(db, 3));
      setReflection(dailyRecord?.note ?? '');
      if (await getFlag(db, 'period_alert')) {
        await syncPeriodAlert(buildForecast(cycleRecords, today)?.nextStart ?? null).catch(() => undefined);
      }
    } catch {
      Alert.alert('Could not load your day', 'Your local dashboard could not be loaded. Please reopen Avelune.');
    } finally {
      setLoading(false);
    }
  }, [db, today]);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));
  const forecast = buildForecast(cycles, today);
  const note = pickNote(notes, today, forecast?.phase === 'period');
  const energy = wellness?.energy ?? [...moodCheckins].reverse().find(item => item.energy !== null)?.energy ?? null;
  const headline = !forecast ? 'Your story starts here'
    : forecast.phase === 'period' ? 'Period in progress'
    : forecast.lateDays > 0 ? `${forecast.lateDays} day(s) past the estimate`
    : forecast.daysUntilNext === 0 ? 'Period estimated today'
    : `Period in about ${forecast.daysUntilNext} day(s)`;
  const latestMood = moodCheckins[moodCheckins.length - 1]?.mood ?? wellness?.mood;
  const stress = wellness?.stress ?? [...moodCheckins].reverse().find(item => item.stress !== null)?.stress ?? null;
  const values: Record<MetricId, string> = {
    mood: latestMood ? moodLabels[latestMood] : 'Not logged',
    water: wellness?.water_ml ? formatWater(wellness.water_ml) : 'Not logged',
    sleep: wellness?.sleep_minutes != null ? `${(wellness.sleep_minutes / 60).toFixed(1)} hrs` : 'Not logged',
    energy: energy != null ? `${energy} / 5` : 'Not logged',
    stress: stress != null ? `${stress} / 5` : 'Not logged',
    activity: wellness?.activity_minutes != null ? `${wellness.activity_minutes} min` : 'Not logged',
    symptoms: symptoms.length ? symptoms.map(item => SYMPTOM_LABELS[item.symptom]).join(', ') : 'Not logged',
  };
  const recent = [
    ...recentSymptoms.map(item => ({ key: `s${item.id}`, date: item.date, text: `${SYMPTOM_LABELS[item.symptom]} · ${item.severity}/10` })),
    ...meals.map(item => ({ key: `m${item.id}`, date: item.date, text: `${item.meal_type}: ${item.description}` })),
    ...cycles.slice(0, 2).map(item => ({ key: `c${item.id}`, date: item.start_date, text: 'Period started' })),
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);

  const open = (id: ActionId) => {
    if (id === 'insights') { router.push('/(tabs)/insights'); return; }
    router.push({ pathname: '/(tabs)/track', params: { section: id === 'checkin' ? 'feel' : id, at: String(Date.now()) } });
  };
  const changeLayout = (next: TodayLayout) => {
    setLayout(next);
    saveLayout(db, next).catch(() => Alert.alert('Could not save layout', 'Please try again.'));
  };
  const saveReflection = async () => {
    try {
      const current = await getWellnessForDate(db, today as LocalDate);
      await saveWellness(db, {
        date: today, mood: current?.mood, energy: current?.energy, stress: current?.stress, waterMl: current?.water_ml ?? 0,
        sleepMinutes: current?.sleep_minutes, activityMinutes: current?.activity_minutes, note: reflection,
      });
      await refresh();
      Alert.alert('Reflection saved', 'It is kept as today\'s note on this phone.');
    } catch (error) {
      Alert.alert('Could not save', error instanceof Error ? error.message : 'Please try again.');
    }
  };
  const title = (text: string) => <Text style={{ color: colors.ink, fontSize: 19, fontWeight: '700' }}>{text}</Text>;
  const section = (id: SectionId) => {
    // Gentle Mode keeps the essentials and leaves out the extra prompts.
    if (gentle && ['ritual', 'reflection', 'phase', 'recent'].includes(id)) return null;
    switch (id) {
      case 'notes': return note ? <NoteReveal note={note} /> : null;
      case 'cycle': return (
        <FadeIn>
        <Card variant="hero" style={{ padding: 22, gap: 12 }}>
          {forecast ? <CycleRing forecast={forecast} /> : null}
          <Text style={{ color: colors.ink, fontSize: 23, fontWeight: '800', textAlign: 'center' }}>{headline}</Text>
          {forecast ? (
            <>
              <Text style={{ color: colors.inkSoft, textAlign: 'center' }}>Next: {formatDate(forecast.nextStart)} (give or take {forecast.spread} days)</Text>
              <Text style={{ color: colors.teal, textAlign: 'center' }}>Fertile window: {formatDate(forecast.fertileStart)} – {formatDate(forecast.fertileEnd)}</Text>
              <Text style={{ color: colors.muted, fontSize: 11, textAlign: 'center' }}>{forecast.basedOn ? `Based on ${forecast.basedOn} of your cycle(s).` : 'Assumes a typical 28-day cycle. Add past periods to personalise.'} Estimates only, never contraception.</Text>
              <Text style={{ color: colors.inkSoft, fontSize: 12, textAlign: 'center' }}>
                Confidence: {forecast.confidence}.{forecast.typicalError !== null ? ` Past estimates were off by about ${forecast.typicalError} day(s).` : ''}{forecast.skipped ? ` ${forecast.skipped} unusual cycle(s) left out.` : ''}
              </Text>
            </>
          ) : <Text style={{ color: colors.inkSoft, textAlign: 'center' }}>Add your last period to see your cycle ring and estimates.</Text>}
          <Pressable hitSlop={6} accessibilityRole="button" onPress={() => router.push('/(tabs)/track')} style={{ backgroundColor: colors.plumDark, borderRadius: 16, padding: 15, alignItems: 'center' }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{forecast?.phase === 'period' ? 'Log today or end period' : 'Log a period'}</Text>
          </Pressable>
        </Card>
        </FadeIn>
      );
      case 'checkin': return (
        <FadeIn delay={120}><QuickLogCard onSaved={refresh} /></FadeIn>
      );
      case 'phase': return (
        forecast ? (
          <Card style={{ gap: 8 }}>
            <Text style={{ color: colors.plum, fontWeight: '700' }}>TODAY · {PHASE_INFO[forecast.phase].title.toUpperCase()}</Text>
            {PHASE_INFO[forecast.phase].tips.map(tip => <Text key={tip} style={{ color: colors.inkSoft, lineHeight: 21 }}>• {tip}</Text>)}
          </Card>
        ) : null
      );
      case 'snapshot': return layout.metrics.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {layout.metrics.map(metric => (
            <Card key={metric} style={{ flexGrow: 1, flexBasis: '44%', gap: 5 }}>
              <Text style={{ color: colors.muted, fontSize: 11 }}>{METRICS[metric]}</Text>
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>{values[metric]}</Text>
            </Card>
          ))}
        </View>
      ) : null;
      case 'ritual': return ritualDone ? null : (
        <Card style={{ gap: 10 }}>
          {title('Daily ritual')}
          <Text style={{ color: colors.inkSoft, lineHeight: 21 }}>{ritualFor(today)}</Text>
          <Pressable hitSlop={6} accessibilityRole="button" onPress={() => { setRitualDone(true); dismissRitual(db, today).catch(() => undefined); }} style={{ minHeight: 48, justifyContent: 'center' }}>
            <Text style={{ color: colors.plum, fontWeight: '700' }}>Done for today</Text>
          </Pressable>
        </Card>
      );
      case 'reflection': return (
        <Card style={{ gap: 10 }}>
          {title('Reflection')}
          <Text style={{ color: colors.inkSoft }}>{promptFor(today)}</Text>
          <GlassInput value={reflection} onChangeText={setReflection} maxLength={500} multiline accessibilityLabel="Today's reflection" placeholder="A few words…" style={{ minHeight: 70, textAlignVertical: 'top' }} />
          <Pressable hitSlop={6} accessibilityRole="button" onPress={saveReflection} style={{ minHeight: 48, justifyContent: 'center' }}><Text style={{ color: colors.plum, fontWeight: '700' }}>Save reflection</Text></Pressable>
        </Card>
      );
      case 'comfort': return (<View style={{ gap: 18 }}><CareCard /><BreathingCard /></View>);
      case 'recent': return (
        <Card style={{ gap: 8 }}>
          {title('Recent activity')}
          {recent.length ? recent.map(item => (
            <Pressable hitSlop={6} key={item.key} accessibilityRole="button" onPress={() => router.push('/(tabs)/track')} style={{ minHeight: 48, justifyContent: 'center' }}>
              <Text style={{ color: colors.inkSoft }}>{formatDate(item.date)} · {item.text}</Text>
            </Pressable>
          )) : <Text style={{ color: colors.muted }}>Your latest periods, symptoms and meals will appear here.</Text>}
        </Card>
      );
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 36, gap: 18 }}>
        <Glow />
        <View style={{ gap: 5 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '600' }}>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
            <Pressable hitSlop={6} accessibilityRole="button" accessibilityLabel="Profile and settings" onPress={() => router.push('/(tabs)/profile')} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.lilac }}>
              <Ionicons name="person" size={20} color={colors.blush} />
            </Pressable>
          </View>
          <Text style={{ color: colors.ink, fontSize: 34, fontFamily: headingFont }}>{greeting(new Date().getHours())}{displayName ? `, ${displayName}` : ''}</Text>
        </View>

        {layout.actions.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {layout.actions.map(id => (
              <Pressable hitSlop={6} key={id} accessibilityRole="button" accessibilityLabel={`Quick action ${ACTIONS[id]}`} onPress={() => open(id)} style={{ flexGrow: 1, minHeight: 48, paddingHorizontal: 14, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.plumDark }}>
                <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 12 }}>+ {ACTIONS[id]}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {gentle || loading ? null : <MilestoneCard />}
        {loading ? <Card><Text style={{ color: colors.muted }}>Loading your day…</Text></Card> : layout.order.filter(id => !layout.hidden.includes(id)).map(id => <Fragment key={id}>{section(id)}</Fragment>)}

        <CustomiseCard layout={layout} onChange={changeLayout} />
        <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>Stored only on this phone. No account, no cloud.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
