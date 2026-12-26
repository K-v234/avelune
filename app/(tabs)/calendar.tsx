import { useCallback, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { colors, spacing } from '@/constants/theme';
import { daysBetween } from '@/lib/date';
import { averageCycleLength, estimateNextPeriod, listCycles, listPeriodDays, type CycleRecord, type PeriodDayRecord } from '@/features/cycle/cycleRepository';

export default function CalendarScreen() {
  const db = useSQLiteContext();
  const [cycles, setCycles] = useState<CycleRecord[]>([]);
  const [days, setDays] = useState<Record<number, PeriodDayRecord[]>>({});
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const records = await listCycles(db);
      setCycles(records);
      const entries = await Promise.all(records.map(async cycle => [cycle.id, await listPeriodDays(db, cycle.id)] as const));
      setDays(Object.fromEntries(entries));
    } catch {
      Alert.alert('Could not load', 'Your cycle history could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [db]);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const average = averageCycleLength(cycles);
  const estimate = estimateNextPeriod(cycles);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 36, gap: 16 }}>
        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>YOUR HISTORY</Text>
        <Text style={{ color: colors.ink, fontSize: 30, fontWeight: '700' }}>Cycle calendar</Text>
        <Text style={{ color: colors.muted, lineHeight: 21 }}>A record of the dates you have logged. Predictions appear only after enough history is available.</Text>

        <Card style={{ backgroundColor: colors.lilac, gap: 8 }}>
          <Text style={{ color: colors.plum, fontWeight: '700' }}>PERSONAL CYCLE PATTERN</Text>
          <Text style={{ color: colors.ink, fontSize: 25, fontWeight: '700' }}>{average ? `About ${average} days` : 'Building your history'}</Text>
          <Text style={{ color: colors.inkSoft, fontSize: 13, lineHeight: 20 }}>{average ? 'Average interval between your logged period starts.' : 'Log at least two period starts to calculate an average interval.'}</Text>
          {estimate ? (
            <View style={{ marginTop: 8, padding: 13, borderRadius: 13, backgroundColor: '#FFFFFF99' }}>
              <Text style={{ color: colors.plum, fontSize: 11, fontWeight: '700' }}>ROUGH NEXT-PERIOD ESTIMATE</Text>
              <Text style={{ color: colors.ink, fontSize: 19, fontWeight: '700', marginTop: 5 }}>{estimate.date}</Text>
              <Text style={{ color: colors.muted, fontSize: 11, marginTop: 5 }}>Based on {estimate.basedOn} recent cycle interval(s). This is an estimate, not a guarantee.</Text>
            </View>
          ) : null}
        </Card>

        <Card style={{ gap: 12 }}>
          <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Period history</Text>
          {loading ? <Text style={{ color: colors.muted }}>Loading your records…</Text> : cycles.length ? cycles.map(cycle => {
            const loggedDays = days[cycle.id] ?? [];
            const duration = cycle.end_date ? daysBetween(cycle.start_date, cycle.end_date) + 1 : null;
            return (
              <View key={cycle.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line, gap: 6 }}>
                <Text style={{ color: colors.ink, fontWeight: '700' }}>{cycle.start_date}</Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>{cycle.end_date ? `Through ${cycle.end_date}` : 'Currently in progress'}</Text>
                <Text style={{ color: colors.plum, fontSize: 12 }}>{loggedDays.length} logged day(s){duration !== null ? ` · ${duration} calendar day(s)` : ''}</Text>
              </View>
            );
          }) : <Text style={{ color: colors.muted, fontSize: 13 }}>Your period records will appear here after you log them in Track.</Text>}
        </Card>
        <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 17 }}>Cycle length is calculated from the first day of one period to the first day of the next. Individual cycles can vary. Avelune does not diagnose conditions or provide contraception guidance.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
