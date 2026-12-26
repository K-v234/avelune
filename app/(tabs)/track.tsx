import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { colors, spacing } from '@/constants/theme';
import { toLocalDate } from '@/lib/date';
import { endPeriod, listCycles, listPeriodDays, logPeriodDay, startPeriod, type CycleRecord, type FlowLevel } from '@/features/cycle/cycleRepository';

const flowOptions: { value: FlowLevel; label: string }[] = [
  { value: 'spotting', label: 'Spotting' }, { value: 'light', label: 'Light' },
  { value: 'medium', label: 'Medium' }, { value: 'heavy', label: 'Heavy' },
];

export default function TrackScreen() {
  const db = useSQLiteContext();
  const [cycles, setCycles] = useState<CycleRecord[]>([]);
  const [flow, setFlow] = useState<FlowLevel>('medium');
  const [selectedDate, setSelectedDate] = useState<string>(toLocalDate(new Date()));
  const [busy, setBusy] = useState(false);
  const active = cycles.find(cycle => !cycle.end_date);
  const today = toLocalDate(new Date());

  const refresh = useCallback(async () => {
    setCycles(await listCycles(db));
  }, [db]);

  useFocusEffect(useCallback(() => { refresh().catch(() => Alert.alert('Could not load', 'Cycle records could not be loaded.')); }, [refresh]));

  async function run(action: () => Promise<void>, successMessage: string) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      await refresh();
      Alert.alert('Saved', successMessage);
    } catch (error) {
      Alert.alert('Could not save', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 36, gap: 16 }}>
        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>CYCLE TRACKING</Text>
        <Text style={{ color: colors.ink, fontSize: 30, fontWeight: '700' }}>Your period</Text>
        <Text style={{ color: colors.muted, lineHeight: 21 }}>Record your period dates and flow. Your entries stay on this device.</Text>

        <Card style={{ gap: 9 }}>
          <Text style={{ color: colors.ink, fontWeight: '700' }}>Date to record</Text>
          <TextInput
            value={selectedDate}
            onChangeText={setSelectedDate}
            placeholder="YYYY-MM-DD"
            keyboardType="numbers-and-punctuation"
            autoCapitalize="none"
            style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 13, color: colors.ink, backgroundColor: colors.background }}
          />
          <Text style={{ color: colors.muted, fontSize: 11 }}>Use YYYY-MM-DD. You can add a previous period date.</Text>
        </Card>

        <Card style={{ backgroundColor: colors.lilac, gap: 12 }}>
          <Text style={{ color: colors.plum, fontWeight: '700' }}>CURRENT STATUS</Text>
          <Text style={{ color: colors.ink, fontSize: 21, fontWeight: '700' }}>{active ? 'Period in progress' : 'No active period'}</Text>
          <Text style={{ color: colors.inkSoft, fontSize: 13 }}>{active ? `Started ${active.start_date}` : 'When your period begins, start a new record here.'}</Text>
          {!active ? (
            <Pressable disabled={busy} onPress={() => run(async () => { await startPeriod(db, selectedDate); }, 'Your period has been started.')} style={{ backgroundColor: colors.plum, padding: 15, borderRadius: 14, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
              <Text style={{ color: 'white', fontWeight: '700' }}>Start period today</Text>
            </Pressable>
          ) : (
            <Pressable disabled={busy} onPress={() => run(async () => { await endPeriod(db, active.id, selectedDate); }, 'Your period has been marked as ended.')} style={{ backgroundColor: colors.plum, padding: 15, borderRadius: 14, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
              <Text style={{ color: 'white', fontWeight: '700' }}>End period today</Text>
            </Pressable>
          )}
        </Card>

        {active ? (
          <Card style={{ gap: 12 }}>
            <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Today's flow</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {flowOptions.map(option => (
                <Pressable key={option.value} onPress={() => setFlow(option.value)} style={{ borderRadius: 20, paddingVertical: 10, paddingHorizontal: 13, backgroundColor: flow === option.value ? colors.plum : colors.lilac }}>
                  <Text style={{ color: flow === option.value ? 'white' : colors.plum, fontWeight: '600', fontSize: 12 }}>{option.label}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable disabled={busy} onPress={() => run(async () => { await logPeriodDay(db, active.id, selectedDate, flow); }, "Today's flow has been updated.")} style={{ borderColor: colors.plum, borderWidth: 1, padding: 13, borderRadius: 13, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
              <Text style={{ color: colors.plum, fontWeight: '700' }}>Save today's flow</Text>
            </Pressable>
          </Card>
        ) : null}

        <Card style={{ gap: 12 }}>
          <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Previous periods</Text>
          {cycles.length ? cycles.map(cycle => (
            <View key={cycle.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 9 }}>
              <Text style={{ color: colors.ink, fontWeight: '600' }}>{cycle.start_date}</Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>{cycle.end_date ? `Ended ${cycle.end_date}` : 'In progress'}</Text>
            </View>
          )) : <Text style={{ color: colors.muted, fontSize: 13 }}>No period records yet. Your history will appear here.</Text>}
        </Card>
        <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 17 }}>Cycle tracking is for personal wellness. Estimates are not medical advice or a reliable method of contraception.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
