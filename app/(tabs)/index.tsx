import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { colors, spacing } from '@/constants/theme';
import { estimateNextPeriod, listCycles, type CycleRecord } from '@/features/cycle/cycleRepository';
import { getWellnessForDate, type DailyWellness } from '@/features/wellness/wellnessRepository';
import { listMoodCheckinsForDate, type MoodCheckin } from '@/features/wellness/moodCheckinRepository';
import { daysBetween, toLocalDate, type LocalDate } from '@/lib/date';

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
  const today = toLocalDate(new Date());

  const refresh = useCallback(async () => {
    setLoading(true);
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
    } catch {
      Alert.alert('Could not load your day', 'Your local dashboard could not be loaded. Please reopen Avelune.');
    } finally {
      setLoading(false);
    }
  }, [db, today]);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));
  const active = cycles.find(cycle => !cycle.end_date);
  const estimate = estimateNextPeriod(cycles);
  const cycleDay = active ? daysBetween(active.start_date, today) + 1 : null;
  const hasCheckIn = Boolean(moodCheckins.length || wellness && (
    wellness.mood || wellness.energy !== null || wellness.stress !== null ||
    wellness.water_ml > 0 || wellness.sleep_minutes !== null ||
    wellness.activity_minutes !== null || wellness.note
  ));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 36, gap: 18 }}>
        <View style={{ gap: 5 }}>
          <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '600', letterSpacing: 1 }}>AVELUNE · YOUR WELLNESS SPACE</Text>
          <Text style={{ color: colors.ink, fontSize: 30, fontWeight: '700' }}>{displayName ? `Hello, ${displayName}` : 'Hello there'}</Text>
          <Text style={{ color: colors.muted, fontSize: 15 }}>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} · A little space to check in with yourself.</Text>
        </View>

        <Card style={{ backgroundColor: colors.lilac, padding: 22, gap: 8 }}>
          <Text style={{ color: colors.plum, fontSize: 13, fontWeight: '700' }}>YOUR CYCLE</Text>
          <Text style={{ color: colors.ink, fontSize: 25, fontWeight: '700' }}>{active ? 'Period in progress' : estimate ? 'Your next period estimate' : 'Your story starts here'}</Text>
          <Text style={{ color: colors.inkSoft, fontSize: 14, lineHeight: 21 }}>
            {active ? `Your latest period started on ${active.start_date}.` : estimate ? `Around ${estimate.date}, based on ${estimate.basedOn} recent cycle interval(s). This date may vary.` : 'Log at least two period starts to begin seeing a personal cycle estimate.'}
          </Text>
          {cycleDay !== null ? <Text style={{ color: colors.plum, fontSize: 12, fontWeight: '700' }}>Cycle day {cycleDay}</Text> : null}
          <Pressable onPress={() => router.push('/(tabs)/calendar')} style={{ alignSelf: 'flex-start', paddingVertical: 7 }}>
            <Text style={{ color: colors.plum, fontSize: 13, fontWeight: '700' }}>Open cycle calendar →</Text>
          </Pressable>
          <Text style={{ color: colors.plum, fontSize: 11 }}>Estimates are not guarantees or contraception guidance.</Text>
        </Card>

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
                <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>{wellness?.energy != null ? wellness.energy + ' / 5' : 'Not logged'}</Text>
              </Card>
            </View>
            <Pressable onPress={() => router.push('/(tabs)/track')} style={{ backgroundColor: colors.plum, borderRadius: 14, padding: 15, alignItems: 'center' }}>
              <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{hasCheckIn ? "Edit today's check-in" : "Complete today's check-in"}</Text>
            </Pressable>
          </>
        )}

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
