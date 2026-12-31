import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { Glow } from '@/components/Glow';
import { ScreenHeader } from '@/components/Screen';
import { FadeIn } from '@/components/Motion';
import { formatDate } from '@/components/DateField';
import { colors, spacing } from '@/constants/theme';
import { addDays, daysBetween, parseLocalDate, toLocalDate } from '@/lib/date';
import { buildForecast } from '@/features/cycle/prediction';
import { averageCycleLength, estimateNextPeriod, listCycles, listPeriodDays, type CycleRecord, type PeriodDayRecord } from '@/features/cycle/cycleRepository';

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function monthStart(value: string): string {
  return value.slice(0, 7) + '-01';
}

function shiftMonth(value: string, amount: number): string {
  const date = parseLocalDate(value);
  return toLocalDate(new Date(date.getUTCFullYear(), date.getUTCMonth() + amount, 1));
}

export default function CalendarScreen() {
  const db = useSQLiteContext();
  const [cycles, setCycles] = useState<CycleRecord[]>([]);
  const [days, setDays] = useState<Record<number, PeriodDayRecord[]>>({});
  const [loading, setLoading] = useState(true);
  const today = toLocalDate(new Date());
  const [month, setMonth] = useState(monthStart(today));
  const [selectedDate, setSelectedDate] = useState(today);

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
  const calendarCells = useMemo(() => {
    const first = parseLocalDate(month);
    const weekday = first.getUTCDay();
    const start = addDays(month, -weekday);
    return Array.from({ length: 42 }, (_, index) => addDays(start, index));
  }, [month]);
  const logged = useMemo(() => {
    const result: Record<string, PeriodDayRecord> = {};
    Object.values(days).flat().forEach(day => { result[day.date] = day; });
    return result;
  }, [days]);
  const forecast = buildForecast(cycles, today);
  const kindOf = (date: string): 'period' | 'predicted' | 'ovulation' | 'fertile' | null => {
    if (logged[date] || cycles.some(cycle => date >= cycle.start_date && date <= (cycle.end_date ?? today))) return 'period';
    if (!forecast) return null;
    const windows = [{ ovulation: forecast.ovulation, fertileStart: forecast.fertileStart, fertileEnd: forecast.fertileEnd }, ...forecast.upcoming];
    if (forecast.upcoming.some(item => date > today && date >= item.start && date <= item.end)) return 'predicted';
    if (windows.some(item => item.ovulation === date)) return 'ovulation';
    if (windows.some(item => date >= item.fertileStart && date <= item.fertileEnd)) return 'fertile';
    return null;
  };
  const kindColor = { period: colors.blush, predicted: '#FF6FA555', ovulation: colors.amber, fertile: colors.teal };
  const kindText = { period: 'Recorded period', predicted: 'Estimated period', ovulation: 'Estimated ovulation', fertile: 'Estimated fertile window' };
  const selectedFlow = logged[selectedDate]?.flow;
  const selectedKind = kindOf(selectedDate);
  const monthLabel = parseLocalDate(month).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 36, gap: 16 }}>
        <Glow />
        <ScreenHeader icon="calendar" eyebrow="YOUR HISTORY" title="Cycle calendar" subtitle="Rose is your period, teal the estimated fertile days, amber estimated ovulation." />

        <FadeIn delay={100}>
        <Card style={{ gap: 13 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Pressable accessibilityLabel="Previous month" onPress={() => setMonth(value => shiftMonth(value, -1))} style={{ padding: 9 }}><Text style={{ color: colors.plum, fontSize: 20 }}>‹</Text></Pressable>
            <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>{monthLabel}</Text>
            <Pressable accessibilityLabel="Next month" onPress={() => setMonth(value => shiftMonth(value, 1))} style={{ padding: 9 }}><Text style={{ color: colors.plum, fontSize: 20 }}>›</Text></Pressable>
          </View>
          <View style={{ flexDirection: 'row' }}>
            {weekdays.map(day => <Text key={day} style={{ flex: 1, textAlign: 'center', color: colors.muted, fontSize: 11, fontWeight: '700' }}>{day}</Text>)}
          </View>
          {Array.from({ length: 6 }, (_, week) => (
            <View key={week} style={{ flexDirection: 'row' }}>
              {calendarCells.slice(week * 7, week * 7 + 7).map(date => {
                const inMonth = date.slice(0, 7) === month.slice(0, 7);
                const isSelected = selectedDate === date;
                const kind = kindOf(date);
                const fill = kind ? { period: colors.blush, predicted: '#FF6FA540', ovulation: colors.amber, fertile: '#45E0C833' }[kind] : 'transparent';
                return (
                  <Pressable key={date} accessibilityRole="button" accessibilityLabel={date + (kind ? ', ' + kindText[kind] : '')} onPress={() => setSelectedDate(date)} style={{ flex: 1, height: 46, alignItems: 'center', justifyContent: 'center', opacity: inMonth ? 1 : 0.3 }}>
                    <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: fill, borderWidth: isSelected ? 2 : date === today ? 1 : 0, borderColor: isSelected ? colors.ink : colors.plum }}>
                      <Text style={{ color: kind === 'period' || kind === 'ovulation' ? colors.background : colors.ink, fontSize: 14, fontWeight: date === today || isSelected ? '800' : '500' }}>{Number(date.slice(-2))}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
            {(Object.keys(kindText) as (keyof typeof kindText)[]).map(key => <Text key={key} style={{ color: kindColor[key], fontSize: 11 }}>● {kindText[key]}</Text>)}
          </View>
          <View style={{ backgroundColor: colors.lilac, borderRadius: 12, padding: 12, gap: 4 }}>
            <Text style={{ color: colors.plum, fontWeight: '700', fontSize: 12 }}>{formatDate(selectedDate)}</Text>
            <Text style={{ color: colors.ink, fontSize: 13 }}>{selectedFlow ? 'Recorded flow: ' + selectedFlow : selectedKind ? kindText[selectedKind] : 'Nothing recorded or estimated for this date.'}</Text>
          </View>
        </Card>

        </FadeIn>

        <Card style={{ backgroundColor: colors.lilac, gap: 8 }}>
          <Text style={{ color: colors.plum, fontWeight: '700' }}>PERSONAL CYCLE PATTERN</Text>
          <Text style={{ color: colors.ink, fontSize: 25, fontWeight: '700' }}>{average ? `About ${average} days` : 'Building your history'}</Text>
          <Text style={{ color: colors.inkSoft, fontSize: 13, lineHeight: 20 }}>{average ? 'Median interval between your logged period starts.' : 'Log at least two period starts to calculate a personal interval.'}</Text>
          {estimate ? (
            <View style={{ marginTop: 8, padding: 13, borderRadius: 13, backgroundColor: colors.surface }}>
              <Text style={{ color: colors.plum, fontSize: 11, fontWeight: '700' }}>ROUGH NEXT-PERIOD ESTIMATE</Text>
              <Text style={{ color: colors.ink, fontSize: 19, fontWeight: '700', marginTop: 5 }}>{formatDate(estimate.date)}</Text>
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
              <View key={cycle.id} style={{ flexDirection: 'row', gap: 14 }}>
                <View style={{ alignItems: 'center', width: 12 }}>
                  <View style={{ width: 12, height: 12, borderRadius: 6, marginTop: 4, backgroundColor: colors.blush }} />
                  <View style={{ flex: 1, width: 2, backgroundColor: colors.line }} />
                </View>
                <View style={{ flex: 1, paddingBottom: 14, gap: 4 }}>
                  <Text style={{ color: colors.ink, fontWeight: '700' }}>{formatDate(cycle.start_date)}</Text>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>{cycle.end_date ? `Through ${formatDate(cycle.end_date)}` : 'Currently in progress'}</Text>
                  <Text style={{ color: colors.plum, fontSize: 12 }}>{loggedDays.length} logged day(s){duration !== null ? ` · ${duration} calendar day(s)` : ''}</Text>
                </View>
              </View>
            );
          }) : <Text style={{ color: colors.muted, fontSize: 13 }}>Your period records will appear here after you log them in Track.</Text>}
        </Card>
        <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 17 }}>Cycle length is calculated from the first day of one period to the first day of the next. Individual cycles can vary. Avelune does not diagnose conditions or provide contraception guidance.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
