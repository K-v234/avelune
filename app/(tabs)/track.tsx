import { Text } from '@/components/Type';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { Glow } from '@/components/Glow';
import { ScreenHeader, Segments } from '@/components/Screen';
import { DateField } from '@/components/DateField';
import { PeriodManagerCard } from '@/features/cycle/PeriodManagerCard';
import { DailyWellnessCard } from '@/features/wellness/DailyWellnessCard';
import { TrackersCard } from '@/features/trackers/TrackersCard';
import { JournalCard } from '@/features/journal/JournalCard';
import { MealJournalCard } from '@/features/wellness/MealJournalCard';
import { SymptomTrackerCard } from '@/features/symptoms/SymptomTrackerCard';
import { SmartCheckinCard } from '@/features/wellness/SmartCheckinCard';
import { colors, spacing } from '@/constants/theme';
import { toLocalDate } from '@/lib/date';
import { endPeriod, listCycles, listPeriodDays, logPeriodDay, startPeriod, type CycleRecord, type FlowLevel, type PeriodDayRecord } from '@/features/cycle/cycleRepository';

const flowOptions: { value: FlowLevel; label: string }[] = [
  { value: 'spotting', label: 'Spotting' }, { value: 'light', label: 'Light' },
  { value: 'medium', label: 'Medium' }, { value: 'heavy', label: 'Heavy' },
];

export default function TrackScreen() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ section?: string; at?: string }>();
  const [cycles, setCycles] = useState<CycleRecord[]>([]);
  const [periodDays, setPeriodDays] = useState<Record<number, PeriodDayRecord[]>>({});
  const [flow, setFlow] = useState<FlowLevel>('medium');
  const [selectedDate, setSelectedDate] = useState<string>(toLocalDate(new Date()));
  const [selectedCycleId, setSelectedCycleId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const bump = useCallback(() => setVersion(value => value + 1), []);
  const [jump, setJump] = useState<{ section: string; at: string } | null>(null);
  // Whichever asked last wins: a tile here or a quick action on Today.
  useEffect(() => { if (params.section) setJump({ section: params.section, at: params.at ?? '' }); }, [params.section, params.at]);
  const active = cycles.find(cycle => !cycle.end_date);
  const today = toLocalDate(new Date());
  const selectedCycle = cycles.find(cycle => cycle.id === selectedCycleId) ?? active ?? cycles[0] ?? null;

  const refresh = useCallback(async () => {
    const records = await listCycles(db);
    setCycles(records);
    const entries = await Promise.all(records.map(async cycle => [cycle.id, await listPeriodDays(db, cycle.id)] as const));
    setPeriodDays(Object.fromEntries(entries));
    setSelectedCycleId(current => current && records.some(cycle => cycle.id === current) ? current : (records.find(cycle => !cycle.end_date)?.id ?? records[0]?.id ?? null));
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

  function chooseDay(day: PeriodDayRecord) {
    setSelectedCycleId(day.cycle_id);
    setSelectedDate(day.date);
    setFlow(day.flow);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 36, gap: 16 }}>
        <Glow />
        <ScreenHeader icon="add-circle" eyebrow="DAILY LOG" title="Track your day" subtitle="Pick a date, then log what matters. Everything stays on this phone." />

        <Card style={{ gap: 9 }}>
          <DateField label="Date to record" value={selectedDate} onChange={setSelectedDate} />
        </Card>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {([['Period', '🩸', 'period'], ['Mood', '🙂', 'feel'], ['Symptoms', '🔥', 'body'], ['Water', '💧', 'body'], ['Sleep', '🌙', 'body'], ['Activity', '🚶', 'body'], ['Meals', '🍲', 'body'], ['Journal', '📔', 'journal']] as const).map(([label, emoji, section]) => (
            <Pressable hitSlop={6} key={label} accessibilityRole="button" accessibilityLabel={`Log ${label}`} onPress={() => setJump({ section, at: String(Date.now()) })} style={{ flexGrow: 1, flexBasis: '22%', minHeight: 64, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: colors.lilac }}>
              <Text style={{ fontSize: 22 }}>{emoji}</Text>
              <Text style={{ color: colors.ink, fontSize: 11 }}>{label}</Text>
            </Pressable>
          ))}
        </View>

        <Segments request={jump?.section} requestKey={jump?.at} sections={[
          { id: 'period', label: 'Period', content: (<>
        <Card style={{ gap: 10 }}>
          <Text style={{ color: colors.ink, fontWeight: '700' }}>Flow level for the selected date</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {flowOptions.map(option => (
              <Pressable hitSlop={6} key={option.value} accessibilityRole="button" accessibilityState={{ selected: flow === option.value }} onPress={() => setFlow(option.value)} style={{ flexGrow: 1, alignItems: 'center', borderRadius: 18, paddingVertical: 12, paddingHorizontal: 10, backgroundColor: flow === option.value ? colors.plumDark : colors.lilac }}>
                <Text style={{ color: flow === option.value ? 'white' : colors.ink, fontWeight: '600', fontSize: 12, textAlign: 'center' }}>{'💧'.repeat(flowOptions.indexOf(option) + 1)}{'\n'}{option.label}</Text>
              </Pressable>
            ))}
          </View>
        </Card>

        <Card style={{ backgroundColor: colors.lilac, gap: 12 }}>
          <Text style={{ color: colors.plum, fontWeight: '700' }}>CURRENT STATUS</Text>
          <Text style={{ color: colors.ink, fontSize: 21, fontWeight: '700' }}>{active ? 'Period in progress' : 'No active period'}</Text>
          <Text style={{ color: colors.inkSoft, fontSize: 13 }}>{active ? `Started ${active.start_date}` : 'When your period begins, start a new record here.'}</Text>
          {!active ? (
            <Pressable accessibilityRole="button" hitSlop={6} disabled={busy} onPress={() => run(async () => { await startPeriod(db, selectedDate, flow); }, 'Your period has been started.')} style={{ backgroundColor: colors.plumDark, padding: 15, borderRadius: 14, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
              <Text style={{ color: 'white', fontWeight: '700' }}>Start period on selected date</Text>
            </Pressable>
          ) : (
            <Pressable accessibilityRole="button" hitSlop={6} disabled={busy} onPress={() => run(async () => { await endPeriod(db, active.id, selectedDate); }, 'Your period has been marked as ended.')} style={{ backgroundColor: colors.plumDark, padding: 15, borderRadius: 14, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
              <Text style={{ color: 'white', fontWeight: '700' }}>End period on selected date</Text>
            </Pressable>
          )}
        </Card>

        {selectedCycle ? (
          <Card style={{ gap: 12 }}>
            <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Edit a flow entry</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>Choose a logged day below to correct its flow. You can also add a missing day within the selected period.</Text>
            <Pressable accessibilityRole="button" hitSlop={6} disabled={busy} onPress={() => run(async () => { await logPeriodDay(db, selectedCycle.id, selectedDate, flow); }, 'The flow entry has been saved.')} style={{ borderColor: colors.plum, borderWidth: 1, padding: 13, borderRadius: 13, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
              <Text style={{ color: colors.plum, fontWeight: '700' }}>Save flow for {selectedDate}</Text>
            </Pressable>
          </Card>
        ) : null}

        <Card style={{ gap: 12 }}>
          <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Period history</Text>
          {cycles.length ? cycles.map(cycle => {
            const days = periodDays[cycle.id] ?? [];
            const chosen = selectedCycle?.id === cycle.id;
            return (
              <View key={cycle.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 10, gap: 8 }}>
                <Pressable hitSlop={6} accessibilityRole="button" accessibilityState={{ selected: chosen }} onPress={() => { setSelectedCycleId(cycle.id); setSelectedDate(cycle.start_date); const firstDay = days[0]; if (firstDay) setFlow(firstDay.flow); }} style={{ gap: 4 }}>
                  <Text style={{ color: colors.ink, fontWeight: '700' }}>{cycle.start_date}{chosen ? ' · Selected' : ''}</Text>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>{cycle.end_date ? `Ended ${cycle.end_date}` : 'In progress'} · {days.length} logged day(s)</Text>
                </Pressable>
                {days.length ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
                    {days.map(day => (
                      <Pressable hitSlop={6} key={day.id} accessibilityRole="button" accessibilityLabel={day.date + ', ' + day.flow + ' flow'} onPress={() => chooseDay(day)} style={{ borderRadius: 10, paddingVertical: 7, paddingHorizontal: 9, backgroundColor: selectedDate === day.date && selectedCycle?.id === cycle.id ? colors.plumDark : colors.lilac }}>
                        <Text style={{ color: selectedDate === day.date && selectedCycle?.id === cycle.id ? 'white' : colors.plum, fontSize: 11, fontWeight: '600' }}>{day.date.slice(5)} · {day.flow}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : <Text style={{ color: colors.muted, fontSize: 12 }}>No flow days recorded.</Text>}
              </View>
            );
          }) : <Text style={{ color: colors.muted, fontSize: 13 }}>No period records yet. Your history will appear here.</Text>}
        </Card>
        <PeriodManagerCard cycles={cycles} onChanged={refresh} />
          </>) },
          { id: 'feel', label: 'Check-in', content: <SmartCheckinCard date={selectedDate} /> },
          { id: 'body', label: 'Body', content: (<>
            <SymptomTrackerCard date={selectedDate} />
            <TrackersCard date={selectedDate} version={version} onChanged={bump} />
            <DailyWellnessCard date={selectedDate} version={version} onChanged={bump} />
            <MealJournalCard date={selectedDate} />
          </>) },
          { id: 'journal', label: 'Journal', content: <JournalCard date={selectedDate} /> },
        ]} />
        <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 17 }}>Cycle tracking is for personal wellness. Estimates are not medical advice or a reliable method of contraception.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
