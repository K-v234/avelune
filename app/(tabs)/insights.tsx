import { useCallback, useMemo, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { colors, spacing } from '@/constants/theme';
import { listWellness, type DailyWellness } from '@/features/wellness/wellnessRepository';

function average(values: number[]): number | null {
  if (!values.length) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

export default function InsightsScreen() {
  const db = useSQLiteContext();
  const [records, setRecords] = useState<DailyWellness[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setRecords(await listWellness(db, 30));
    } catch {
      Alert.alert('Could not load', 'Your wellness history could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [db]);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const summary = useMemo(() => ({
    water: average(records.filter(item => item.water_ml > 0).map(item => item.water_ml)),
    sleep: average(records.filter(item => item.sleep_minutes !== null).map(item => item.sleep_minutes as number)),
    activity: average(records.filter(item => item.activity_minutes !== null).map(item => item.activity_minutes as number)),
    moodCount: records.filter(item => item.mood !== null).length,
  }), [records]);

  const moodLabels: Record<string, string> = { great: 'Great', good: 'Good', okay: 'Okay', low: 'Low', difficult: 'Difficult' };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 36, gap: 16 }}>
        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>YOUR PATTERNS</Text>
        <Text style={{ color: colors.ink, fontSize: 30, fontWeight: '700' }}>Wellness insights</Text>
        <Text style={{ color: colors.muted, lineHeight: 21 }}>A gentle summary of the information you choose to record. These are personal logs, not medical conclusions.</Text>

        {loading ? <Card><Text style={{ color: colors.muted }}>Loading your history…</Text></Card> : records.length ? (
          <>
            <Card style={{ backgroundColor: colors.lilac, gap: 7 }}>
              <Text style={{ color: colors.plum, fontWeight: '700', fontSize: 12 }}>YOUR LAST 30 ENTRIES</Text>
              <Text style={{ color: colors.ink, fontSize: 27, fontWeight: '700' }}>{records.length} check-in day(s)</Text>
              <Text style={{ color: colors.inkSoft, fontSize: 13 }}>Mood recorded on {summary.moodCount} day(s).</Text>
            </Card>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              <Card style={{ flexGrow: 1, flexBasis: '44%', gap: 5 }}>
                <Text style={{ fontSize: 20 }}>💧</Text>
                <Text style={{ color: colors.muted, fontSize: 11 }}>Average logged water</Text>
                <Text style={{ color: colors.ink, fontSize: 20, fontWeight: '700' }}>{summary.water === null ? '—' : summary.water + ' ml'}</Text>
              </Card>
              <Card style={{ flexGrow: 1, flexBasis: '44%', gap: 5 }}>
                <Text style={{ fontSize: 20 }}>🌙</Text>
                <Text style={{ color: colors.muted, fontSize: 11 }}>Average logged sleep</Text>
                <Text style={{ color: colors.ink, fontSize: 20, fontWeight: '700' }}>{summary.sleep === null ? '—' : (summary.sleep / 60).toFixed(1) + ' hrs'}</Text>
              </Card>
              <Card style={{ flexGrow: 1, flexBasis: '44%', gap: 5 }}>
                <Text style={{ fontSize: 20 }}>🌿</Text>
                <Text style={{ color: colors.muted, fontSize: 11 }}>Average activity</Text>
                <Text style={{ color: colors.ink, fontSize: 20, fontWeight: '700' }}>{summary.activity === null ? '—' : summary.activity + ' min'}</Text>
              </Card>
            </View>
            <Card style={{ gap: 10 }}>
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Recent check-ins</Text>
              {records.slice(0, 14).map(record => (
                <View key={record.date} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line, gap: 4 }}>
                  <Text style={{ color: colors.ink, fontWeight: '700' }}>{record.date}</Text>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>{record.mood ? moodLabels[record.mood] : 'Mood not recorded'} · {record.water_ml} ml water{record.sleep_minutes !== null ? ' · ' + (record.sleep_minutes / 60).toFixed(1) + ' hrs sleep' : ''}</Text>
                  {record.note ? <Text style={{ color: colors.inkSoft, fontSize: 12 }}>{record.note}</Text> : null}
                </View>
              ))}
            </Card>
          </>
        ) : (
          <Card style={{ gap: 8 }}>
            <Text style={{ fontSize: 24 }}>🌱</Text>
            <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>Your patterns start with a check-in</Text>
            <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20 }}>Visit Track to record mood, energy, stress, water, sleep or activity. Your entries will appear here as a private summary.</Text>
          </Card>
        )}
        <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 17 }}>Averages describe only the entries you logged. Missing days are not treated as zero, and patterns do not establish cause or diagnosis.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
