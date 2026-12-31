import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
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
import { colors, spacing } from '@/constants/theme';
import { listCycles, type CycleRecord } from '@/features/cycle/cycleRepository';
import { getWellnessForDate, type DailyWellness } from '@/features/wellness/wellnessRepository';
import { listMoodCheckinsForDate, type MoodCheckin } from '@/features/wellness/moodCheckinRepository';
import { toLocalDate, type LocalDate } from '@/lib/date';

const moodLabels: Record<string, string> = {
  great: 'Great', good: 'Good', okay: 'Okay', low: 'Low', difficult: 'Difficult',
};

export default function HomeScreen() {
  const db = useSQLiteContext();
  const [cycles, setCycles] = useState<CycleRecord[]>([]);
  const [wellness, setWellness] = useState<DailyWellness | null>(null);
  const [moodCheckins, setMoodCheckins] = useState<MoodCheckin[]>([]);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<LoveNote[]>([]);
  const today = toLocalDate(new Date());

  const refresh = useCallback(async () => {
    try {
      const [profile, cycleRecords, dailyRecord, checkins] = await Promise.all([
        db.getFirstAsync<{ display_name: string | null }>('SELECT display_name FROM profile WHERE id = 1'),
        listCycles(db),
        getWellnessForDate(db, today as LocalDate),
        listMoodCheckinsForDate(db, today),
      ]);
      setDisplayName(profile?.display_name?.trim() || null);
      setCycles(cycleRecords);
      setWellness(dailyRecord);
      setMoodCheckins(checkins);
      setNotes(await listNotes(db));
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
  const hasCheckIn = Boolean(moodCheckins.length || wellness && (
    wellness.mood || wellness.energy !== null || wellness.stress !== null ||
    wellness.water_ml > 0 || wellness.sleep_minutes !== null ||
    wellness.activity_minutes !== null || wellness.note
  ));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 36, gap: 18 }}>
        <Glow />
        <View style={{ gap: 5 }}>
          <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '600', letterSpacing: 1 }}>AVELUNE · YOUR WELLNESS SPACE</Text>
          <Text style={{ color: colors.ink, fontSize: 30, fontWeight: '700' }}>{displayName ? `Hello, ${displayName}` : 'Hello there'}</Text>
          <Text style={{ color: colors.muted, fontSize: 15 }}>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} · A little space to check in with yourself.</Text>
        </View>

        {note ? <NoteReveal note={note} /> : null}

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
          <Pressable accessibilityRole="button" onPress={() => router.push('/(tabs)/track')} style={{ backgroundColor: colors.plumDark, borderRadius: 16, padding: 15, alignItems: 'center' }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{forecast?.phase === 'period' ? 'Log today or end period' : 'Log a period'}</Text>
          </Pressable>
        </Card>
        </FadeIn>

        <FadeIn delay={120}><QuickLogCard onSaved={refresh} /></FadeIn>

        {forecast ? (
          <Card style={{ gap: 8 }}>
            <Text style={{ color: colors.plum, fontWeight: '700' }}>TODAY · {PHASE_INFO[forecast.phase].title.toUpperCase()}</Text>
            {PHASE_INFO[forecast.phase].tips.map(tip => <Text key={tip} style={{ color: colors.inkSoft, lineHeight: 21 }}>• {tip}</Text>)}
          </Card>
        ) : null}

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: colors.ink, fontSize: 19, fontWeight: '700' }}>Today's check-in</Text>
          <Pressable onPress={() => router.push('/(tabs)/track')}><Text style={{ color: colors.plum, fontSize: 12, fontWeight: '700' }}>Update →</Text></Pressable>
        </View>
        {loading ? <Card><Text style={{ color: colors.muted }}>Loading today's entries…</Text></Card> : (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              <Card style={{ flexGrow: 1, flexBasis: '44%', gap: 5 }}>
                <Text style={{ fontSize: 21 }}>🌿</Text>
                <Text style={{ color: colors.muted, fontSize: 11 }}>Mood</Text>
                <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>{(moodCheckins[moodCheckins.length - 1]?.mood ?? wellness?.mood) ? moodLabels[(moodCheckins[moodCheckins.length - 1]?.mood ?? wellness?.mood)!] : 'Not logged'}</Text>
              </Card>
              <Card style={{ flexGrow: 1, flexBasis: '44%', gap: 5 }}>
                <Text style={{ fontSize: 21 }}>💧</Text>
                <Text style={{ color: colors.muted, fontSize: 11 }}>Water</Text>
                <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>{wellness?.water_ml ?? 0} ml</Text>
              </Card>
              <Card style={{ flexGrow: 1, flexBasis: '44%', gap: 5 }}>
                <Text style={{ fontSize: 21 }}>🌙</Text>
                <Text style={{ color: colors.muted, fontSize: 11 }}>Sleep</Text>
                <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>{wellness?.sleep_minutes != null ? (wellness.sleep_minutes / 60).toFixed(1) + ' hrs' : 'Not logged'}</Text>
              </Card>
              <Card style={{ flexGrow: 1, flexBasis: '44%', gap: 5 }}>
                <Text style={{ fontSize: 21 }}>⚡</Text>
                <Text style={{ color: colors.muted, fontSize: 11 }}>Energy</Text>
                <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>{energy != null ? energy + ' / 5' : 'Not logged'}</Text>
              </Card>
            </View>
            <Pressable onPress={() => router.push('/(tabs)/track')} style={{ backgroundColor: colors.plumDark, borderRadius: 14, padding: 15, alignItems: 'center' }}>
              <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{hasCheckIn ? "Edit today's check-in" : "Complete today's check-in"}</Text>
            </Pressable>
          </>
        )}

        <CareCard />
        <BreathingCard />

        <Pressable onPress={() => router.push('/(tabs)/insights')}>
          <Card style={{ gap: 5 }}>
            <Text style={{ color: colors.ink, fontSize: 16, fontWeight: '700' }}>Your personal patterns</Text>
            <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20 }}>Review your recorded mood, sleep, energy, hydration and cycle-day observations.</Text>
            <Text style={{ color: colors.plum, fontWeight: '700', fontSize: 12 }}>View insights →</Text>
          </Card>
        </Pressable>

        <Card>
          <Text style={{ color: colors.ink, fontSize: 16, fontWeight: '700' }}>Your privacy comes first</Text>
          <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 6 }}>Your wellness information is stored locally. Avelune does not require an account or cloud sync.</Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
