import { Text } from '@/components/Type';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { Glow } from '@/components/Glow';
import { ScreenHeader, Segments } from '@/components/Screen';
import { formatDate } from '@/components/DateField';
import { CycleRing } from '@/features/cycle/CycleRing';
import { CycleCompare } from '@/features/cycle/CycleCompare';
import { ALGORITHM_VERSION, cycleHistory, EDUCATION } from '@/features/cycle/analysis';
import { listRecentSymptoms } from '@/features/symptoms/symptomRepository';
import { colors, spacing } from '@/constants/theme';
import { addDays, parseLocalDate, toLocalDate } from '@/lib/date';
import { buildForecast, PHASE_INFO } from '@/features/cycle/prediction';
import { listCycles, listPeriodDays, type CycleRecord, type PeriodDayRecord } from '@/features/cycle/cycleRepository';

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function monthStart(value: string): string {
  return value.slice(0, 7) + '-01';
}

function shiftMonth(value: string, amount: number): string {
  const date = parseLocalDate(value);
  return toLocalDate(new Date(date.getUTCFullYear(), date.getUTCMonth() + amount, 1));
}

export default function CycleScreen() {
  const db = useSQLiteContext();
  const [cycles, setCycles] = useState<CycleRecord[]>([]);
  const [days, setDays] = useState<Record<number, PeriodDayRecord[]>>({});
  const [loading, setLoading] = useState(true);
  const [symptomDates, setSymptomDates] = useState<Set<string>>(new Set());
  const today = toLocalDate(new Date());
  const [month, setMonth] = useState(monthStart(today));
  const [selectedDate, setSelectedDate] = useState(today);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const records = await listCycles(db);
      setCycles(records);
      setSymptomDates(new Set((await listRecentSymptoms(db, 365)).map(item => item.date)));
      const entries = await Promise.all(records.map(async cycle => [cycle.id, await listPeriodDays(db, cycle.id)] as const));
      setDays(Object.fromEntries(entries));
    } catch {
      Alert.alert('Could not load', 'Your cycle history could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [db]);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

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
  const history = cycleHistory(cycles);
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
        <ScreenHeader icon="calendar" eyebrow="YOUR HISTORY" title="Your cycle" subtitle="Recorded dates and estimates, clearly kept apart." />

        <Segments sections={[
          { id: 'overview', label: 'Overview', content: (<>
        {forecast ? (
          <>
            <Card variant="hero" style={{ gap: 10, alignItems: 'center' }}>
              <CycleRing forecast={forecast} />
              <Text style={{ color: colors.ink, fontSize: 20, fontWeight: '800' }}>{PHASE_INFO[forecast.phase].title}</Text>
              <Text style={{ color: colors.inkSoft, textAlign: 'center' }}>Last period started {formatDate(history.find(row => row.start <= today)!.start)} · Cycle about {forecast.cycleLength} days</Text>
              <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>Ring: rose is period, teal is estimated fertile days, the dot is today.</Text>
            </Card>
            <Card style={{ gap: 10 }}>
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Coming up (estimates)</Text>
              {forecast.upcoming.map(item => (
                <View key={item.start} style={{ gap: 2 }}>
                  <Text style={{ color: colors.blush, fontWeight: '700' }}>Period {formatDate(item.start)} – {formatDate(item.end)}</Text>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>Fertile {formatDate(item.fertileStart)} – {formatDate(item.fertileEnd)}</Text>
                </View>
              ))}
            </Card>
            <Card style={{ gap: 8 }}>
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>How this is estimated</Text>
              <Text style={{ color: colors.inkSoft, lineHeight: 21 }}>{forecast.basedOn ? `The middle value of your last ${forecast.basedOn} usual cycle(s), with recent ones counted twice.` : 'No complete cycle yet, so a typical 28 days is assumed.'} Ovulation is placed 14 days before the next period.</Text>
              <Text style={{ color: colors.inkSoft }}>Confidence: {forecast.confidence}. Window of ±{forecast.spread} days.{forecast.typicalError !== null ? ` Past estimates were off by about ${forecast.typicalError} day(s).` : ''}{forecast.skipped ? ` ${forecast.skipped} unusual cycle(s) left out.` : ''}</Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>Method version {ALGORITHM_VERSION}. It cannot detect ovulation and is not contraception or diagnosis.</Text>
            </Card>
          </>
        ) : (
          <Card style={{ gap: 8 }}>
            <Text style={{ color: colors.ink, fontSize: 19, fontWeight: '700' }}>No estimate yet</Text>
            <Text style={{ color: colors.inkSoft, lineHeight: 21 }}>Add the first day of your last period and this page fills with your ring, upcoming dates and how they were worked out.</Text>
          </Card>
        )}
          </>) },
          { id: 'month', label: 'Calendar', content: (<>
        <Card style={{ gap: 13 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Pressable accessibilityRole="button" hitSlop={6} accessibilityLabel="Previous month" onPress={() => setMonth(value => shiftMonth(value, -1))} style={{ padding: 9 }}><Text style={{ color: colors.plum, fontSize: 20 }}>‹</Text></Pressable>
            <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>{monthLabel}</Text>
            <Pressable accessibilityRole="button" hitSlop={6} accessibilityLabel="Next month" onPress={() => setMonth(value => shiftMonth(value, 1))} style={{ padding: 9 }}><Text style={{ color: colors.plum, fontSize: 20 }}>›</Text></Pressable>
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
                  <Pressable hitSlop={6} key={date} accessibilityRole="button" accessibilityLabel={date + (kind ? ', ' + kindText[kind] : '') + (symptomDates.has(date) ? ', symptoms logged' : '')} onPress={() => setSelectedDate(date)} style={{ flex: 1, height: 50, alignItems: 'center', justifyContent: 'center', opacity: inMonth ? 1 : 0.3 }}>
                    <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: fill, borderWidth: isSelected ? 2 : date === today ? 1 : 0, borderColor: isSelected ? colors.ink : colors.plum }}>
                      <Text style={{ color: kind === 'period' || kind === 'ovulation' ? colors.onAccent : colors.ink, fontSize: 14, fontWeight: date === today || isSelected ? '800' : '500' }}>{Number(date.slice(-2))}</Text>
                    </View>
                    <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: symptomDates.has(date) ? colors.plum : 'transparent' }} />
                  </Pressable>
                );
              })}
            </View>
          ))}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
            {(Object.keys(kindText) as (keyof typeof kindText)[]).map(key => <Text key={key} style={{ color: kindColor[key], fontSize: 11 }}>● {kindText[key]}</Text>)}
            <Text style={{ color: colors.plum, fontSize: 11 }}>• Symptoms logged (dot below)</Text>
          </View>
          <View style={{ backgroundColor: colors.lilac, borderRadius: 12, padding: 12, gap: 4 }}>
            <Text style={{ color: colors.plum, fontWeight: '700', fontSize: 12 }}>{formatDate(selectedDate)}</Text>
            <Text style={{ color: colors.ink, fontSize: 13 }}>{selectedFlow ? 'Recorded flow: ' + selectedFlow : selectedKind ? kindText[selectedKind] : 'Nothing recorded or estimated for this date.'}</Text>
          </View>
        </Card>

          </>) },
          { id: 'history', label: 'History', content: (<>
        <Card style={{ gap: 12 }}>
          <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Period history</Text>
          {loading ? <Text style={{ color: colors.muted }}>Loading your records…</Text> : history.length ? history.map(row => (
            <View key={row.id} style={{ flexDirection: 'row', gap: 14 }}>
              <View style={{ alignItems: 'center', width: 12 }}>
                <View style={{ width: 12, height: 12, borderRadius: 6, marginTop: 4, backgroundColor: colors.blush }} />
                <View style={{ flex: 1, width: 2, backgroundColor: colors.line }} />
              </View>
              <View style={{ flex: 1, paddingBottom: 14, gap: 4 }}>
                <Text style={{ color: colors.ink, fontWeight: '700' }}>{formatDate(row.start)}</Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>{row.end ? `Through ${formatDate(row.end)}` : 'No end date'}</Text>
                <Text style={{ color: colors.plum, fontSize: 12 }}>{row.periodDays !== null ? `Period ${row.periodDays} day(s)` : 'Period length unknown'} · {row.cycleDays !== null ? `Cycle ${row.cycleDays} days` : 'Cycle not finished'} · {(days[row.id] ?? []).length} logged day(s)</Text>
                {row.note ? <Text style={{ color: colors.amber, fontSize: 12 }}>{row.note}</Text> : null}
              </View>
            </View>
          )) : <Text style={{ color: colors.muted, fontSize: 13 }}>Your period records will appear here after you log them.</Text>}
          <Pressable hitSlop={6} accessibilityRole="button" onPress={() => router.push({ pathname: '/(tabs)/track', params: { section: 'period', at: String(Date.now()) } })} style={{ minHeight: 48, justifyContent: 'center' }}>
            <Text style={{ color: colors.plum, fontWeight: '700' }}>Add or correct a period →</Text>
          </Pressable>
        </Card>
            <CycleCompare rows={history} />
          </>) },
          { id: 'learn', label: 'Learn', content: (<>
        {EDUCATION.map(item => (
          <Card key={item.title} style={{ gap: 6 }}>
            <Text style={{ color: colors.ink, fontSize: 16, fontWeight: '700' }}>{item.title}</Text>
            <Text style={{ color: colors.inkSoft, lineHeight: 21 }}>{item.body}</Text>
          </Card>
        ))}
          </>) },
        ]} />
        <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 17 }}>Cycle length is calculated from the first day of one period to the first day of the next. Individual cycles can vary. Avelune does not diagnose conditions or provide contraception guidance.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
