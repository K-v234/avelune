import { useCallback, useMemo, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card } from '@/components/Card';
import { colors, spacing } from '@/constants/theme';
import { listWellness, type DailyWellness } from '@/features/wellness/wellnessRepository';
import { buildWellnessPatterns } from '@/features/wellness/wellnessPatterns';
import { listRecentMeals, type MealEntry } from '@/features/wellness/mealRepository';
import { listCycles, listPeriodDays } from '@/features/cycle/cycleRepository';

const moodLabels: Record<string, string> = { great: 'Great', good: 'Good', okay: 'Okay', low: 'Low', difficult: 'Difficult' };

export default function InsightsScreen() {
  const db = useSQLiteContext();
  const [records, setRecords] = useState<DailyWellness[]>([]);
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [periodDates, setPeriodDates] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [wellness, recentMeals, cycles] = await Promise.all([listWellness(db, 30), listRecentMeals(db, 12), listCycles(db)]);
      const days = await Promise.all(cycles.map(cycle => listPeriodDays(db, cycle.id)));
      setRecords(wellness);
      setMeals(recentMeals);
      setPeriodDates(days.flat().map(day => day.date));
    } catch {
      Alert.alert('Could not load', 'Your private wellness history could not be loaded.');
    } finally { setLoading(false); }
  }, [db]);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));
  const patterns = useMemo(() => buildWellnessPatterns(records, periodDates), [records, periodDates]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 36, gap: 16 }}>
        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>YOUR PATTERNS</Text>
        <Text style={{ color: colors.ink, fontSize: 30, fontWeight: '700' }}>Wellness insights</Text>
        <Text style={{ color: colors.muted, lineHeight: 21 }}>A private summary of what you record. Averages and comparisons describe your logs; they do not establish cause or diagnose a condition.</Text>
        {loading ? <Card><Text style={{ color: colors.muted }}>Loading your history…</Text></Card> : (
          <>
            <Card style={{ backgroundColor: colors.lilac, gap: 7 }}>
              <Text style={{ color: colors.plum, fontWeight: '700', fontSize: 12 }}>RECORDED HISTORY</Text>
              <Text style={{ color: colors.ink, fontSize: 27, fontWeight: '700' }}>{patterns.entries} check-in day(s)</Text>
              <Text style={{ color: colors.inkSoft, fontSize: 13 }}>{Object.values(patterns.moodCounts).reduce((sum, count) => sum + count, 0)} mood check-ins · {meals.length} recent meal entries shown below.</Text>
            </Card>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {[
                { icon: '💧', label: 'Average logged water', value: patterns.averageWaterMl === null ? '—' : patterns.averageWaterMl + ' ml' },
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
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Mood overview</Text>
              {patterns.mostLoggedMood ? <Text style={{ color: colors.inkSoft, fontSize: 13 }}>Most frequently logged: {moodLabels[patterns.mostLoggedMood]}.</Text> : <Text style={{ color: colors.muted, fontSize: 13 }}>No mood entries yet.</Text>}
              {(['great', 'good', 'okay', 'low', 'difficult'] as const).map(mood => <View key={mood} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 }}>
                <Text style={{ color: colors.ink }}>{moodLabels[mood]}</Text><Text style={{ color: colors.plum, fontWeight: '700' }}>{patterns.moodCounts[mood]}</Text>
              </View>)}
            </Card>
            <Card style={{ gap: 8 }}>
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Cycle and energy</Text>
              {patterns.periodComparisonAvailable ? <Text style={{ color: colors.inkSoft, fontSize: 13 }}>Average logged energy on period days: {patterns.periodDayAverageEnergy} / 5. On other logged days: {patterns.nonPeriodDayAverageEnergy} / 5. This is a personal description, not a prediction or medical conclusion.</Text> : <Text style={{ color: colors.muted, fontSize: 13 }}>A cycle-day energy comparison appears after at least three energy logs on recorded period days and three on other days.</Text>}
            </Card>
            <Card style={{ gap: 8 }}>
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Your observations</Text>
              {patterns.stressSleepComparisonAvailable ? <Text style={{ color: colors.inkSoft, fontSize: 13 }}>Average logged sleep on higher-stress days (4–5): {(patterns.highStressSleepMinutes! / 60).toFixed(1)} hours. On lower-stress days (1–3): {(patterns.lowerStressSleepMinutes! / 60).toFixed(1)} hours. This is a descriptive comparison, not evidence that one causes the other.</Text> : <Text style={{ color: colors.muted, fontSize: 13 }}>A stress-and-sleep comparison will appear after at least three days with both values in each stress group.</Text>}
            </Card>
            <Card style={{ gap: 9 }}>
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Recent meals</Text>
              {meals.length ? meals.map(meal => <View key={meal.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 7, gap: 3 }}>
                <Text style={{ color: colors.plum, fontSize: 11, fontWeight: '700' }}>{meal.date} · {meal.meal_type.toUpperCase()}</Text>
                <Text style={{ color: colors.ink, fontSize: 13 }}>{meal.description}</Text>
              </View>) : <Text style={{ color: colors.muted, fontSize: 13 }}>Meal entries you add in Track will appear here.</Text>}
            </Card>
            <Card style={{ gap: 9 }}>
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Recent check-ins</Text>
              {records.slice(0, 14).map(record => <View key={record.date} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line, gap: 4 }}>
                <Text style={{ color: colors.ink, fontWeight: '700' }}>{record.date}</Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>{record.mood ? moodLabels[record.mood] : 'Mood not recorded'} · {record.water_ml} ml water{record.sleep_minutes !== null ? ' · ' + (record.sleep_minutes / 60).toFixed(1) + ' hrs sleep' : ''}</Text>
                {record.note ? <Text style={{ color: colors.inkSoft, fontSize: 12 }}>{record.note}</Text> : null}
              </View>)}
            </Card>
          </>
        )}
        <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 17 }}>Only recorded values are summarized. Missing days are not treated as zero. Comparisons are shown only when there are enough observations and are not medical conclusions.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
