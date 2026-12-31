import { Text } from '@/components/Type';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Card } from '@/components/Card';
import { formatDate } from '@/components/DateField';
import { colors, radius } from '@/constants/theme';
import { cycleStats, type HistoryRow } from './analysis';

/** Pick two recorded cycles and see them side by side. */
export function CycleCompare({ rows }: { rows: HistoryRow[] }) {
  const [picked, setPicked] = useState<number[]>([]);
  const stats = cycleStats(rows);
  const chosen = picked.map(id => rows.find(row => row.id === id)).filter((row): row is HistoryRow => Boolean(row));
  const pick = (id: number) => setPicked(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id].slice(-2));
  const days = (value: number | null) => value === null ? 'Not known' : `${value} days`;

  return (
    <Card style={{ gap: 12 }}>
      <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Compare cycles</Text>
      <Text style={{ color: colors.inkSoft, fontSize: 13, lineHeight: 20 }}>
        Average: {stats.averageCycle === null ? 'needs two complete cycles' : `${stats.averageCycle} days`}
        {stats.shortest !== null ? ` · Range ${stats.shortest}–${stats.longest} days` : ''}
        {stats.averagePeriod !== null ? ` · Period about ${stats.averagePeriod} days` : ''}
      </Text>
      <Text style={{ color: colors.muted, fontSize: 12 }}>Coverage: {stats.measuredCycles} measured cycle(s), {stats.endedPeriods} of {rows.length} period(s) with an end date. Choose two below.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {rows.slice(0, 12).map(row => (
          <Pressable hitSlop={6} key={row.id} accessibilityRole="button" accessibilityState={{ selected: picked.includes(row.id) }} onPress={() => pick(row.id)} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 12, borderRadius: radius.control, backgroundColor: picked.includes(row.id) ? colors.plumDark : colors.lilac }}>
            <Text style={{ color: picked.includes(row.id) ? '#FFFFFF' : colors.ink, fontSize: 12 }}>{formatDate(row.start)}</Text>
          </Pressable>
        ))}
      </View>
      {chosen.length === 2 ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {chosen.map(row => (
            <View key={row.id} style={{ flex: 1, gap: 4, padding: 12, borderRadius: radius.control, backgroundColor: colors.lilac }}>
              <Text style={{ color: colors.ink, fontWeight: '700' }}>{formatDate(row.start)}</Text>
              <Text style={{ color: colors.inkSoft, fontSize: 12 }}>Cycle: {days(row.cycleDays)}</Text>
              <Text style={{ color: colors.inkSoft, fontSize: 12 }}>Period: {days(row.periodDays)}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}
