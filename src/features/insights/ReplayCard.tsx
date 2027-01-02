import { Text } from '@/components/Type';
import { formatWater } from '@/design/preferences';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { formatDate } from '@/components/DateField';
import { colors } from '@/constants/theme';
import type { CycleRecord, PeriodDayRecord } from '@/features/cycle/cycleRepository';
import { SYMPTOM_LABELS, type SymptomEntry } from '@/features/symptoms/symptomRepository';
import type { MoodCheckin } from '@/features/wellness/moodCheckinRepository';
import type { DailyWellness } from '@/features/wellness/wellnessRepository';
import { addDays } from '@/lib/date';
import { datesBetween } from './analytics';
import { Empty, Panel } from './Charts';

export function dayDetails(date: string, flow: PeriodDayRecord[], symptoms: SymptomEntry[], checkins: MoodCheckin[], wellness: DailyWellness[]) {
  const parts: string[] = [];
  const period = flow.find(item => item.date === date);
  if (period) parts.push(`Flow: ${period.flow}`);
  symptoms.filter(item => item.date === date).forEach(item => parts.push(`${SYMPTOM_LABELS[item.symptom]} ${item.severity}/10`));
  checkins.filter(item => item.date === date).forEach(item => parts.push(`Felt ${item.mood} (${item.slot})`));
  const day = wellness.find(item => item.date === date);
  if (day?.mood && !checkins.some(item => item.date === date)) parts.push(`Felt ${day.mood}`);
  if (day?.energy != null) parts.push(`Energy ${day.energy}/5`);
  if (day?.sleep_minutes != null) parts.push(`Slept ${(day.sleep_minutes / 60).toFixed(1)} hrs`);
  if (day?.activity_minutes != null) parts.push(`Active ${day.activity_minutes} min`);
  if (day?.water_ml) parts.push(`${formatWater(day.water_ml)} water`);
  return parts;
}

export function ReplayCard({ cycles, periodDays, symptoms, checkins, wellness, today }: {
  cycles: CycleRecord[]; periodDays: Record<number, PeriodDayRecord[]>; symptoms: SymptomEntry[];
  checkins: MoodCheckin[]; wellness: DailyWellness[]; today: string;
}) {
  const sorted = [...cycles].sort((a, b) => b.start_date.localeCompare(a.start_date));
  const [chosen, setChosen] = useState<number | null>(null);
  const cycle = sorted.find(item => item.id === chosen) ?? sorted[0];
  const index = sorted.findIndex(item => item.id === cycle?.id);
  const end = !cycle ? today : index > 0 ? addDays(sorted[index - 1].start_date, -1) : today;
  const days = cycle ? datesBetween(cycle.start_date, end) : [];

  return (
    <Panel title="Cycle Replay" hint="Walk through a cycle day by day. Days with nothing recorded are marked, not filled in.">
      {!cycle ? <Empty text="Cycle Replay appears after you log a period." /> : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {sorted.slice(0, 12).map(item => (
              <Pressable hitSlop={6} key={item.id} accessibilityRole="button" accessibilityState={{ selected: item.id === cycle.id }} onPress={() => setChosen(item.id)} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 24, backgroundColor: item.id === cycle.id ? colors.plumDark : colors.lilac }}>
                <Text style={{ color: item.id === cycle.id ? '#FFFFFF' : colors.ink, fontSize: 12 }}>{formatDate(item.start_date)}</Text>
              </Pressable>
            ))}
          </ScrollView>
          {days.map((date, position) => {
            const parts = dayDetails(date, periodDays[cycle.id] ?? [], symptoms, checkins, wellness);
            return (
              <View key={date} style={{ flexDirection: 'row', gap: 10, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 7 }}>
                <Text style={{ width: 92, color: colors.plum, fontSize: 11, fontWeight: '700' }}>Day {position + 1} · {date.slice(5)}</Text>
                <Text style={{ flex: 1, color: parts.length ? colors.ink : colors.muted, fontSize: 12 }}>{parts.length ? parts.join(' · ') : 'Nothing recorded'}</Text>
              </View>
            );
          })}
        </>
      )}
    </Panel>
  );
}
