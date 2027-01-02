import { Text } from '@/components/Type';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { DateField, formatDate } from '@/components/DateField';
import { colors } from '@/constants/theme';
import { addDays, toLocalDate } from '@/lib/date';
import { addPastPeriod, deletePeriod, updatePeriod, type CycleRecord } from './cycleRepository';

/** Add older periods in any order, or correct and remove existing ones. */
export function PeriodManagerCard({ cycles, onChanged }: { cycles: CycleRecord[]; onChanged: () => Promise<void> }) {
  const db = useSQLiteContext();
  const today = toLocalDate(new Date());
  const [editing, setEditing] = useState<CycleRecord | null>(null);
  const [start, setStart] = useState<string>(addDays(today, -32));
  const [end, setEnd] = useState<string>(addDays(today, -28));
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>, message: string) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      setEditing(null);
      await onChanged();
      Alert.alert('Done', message);
    } catch (error) {
      Alert.alert('Could not save', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const save = () => run(
    () => editing
      ? updatePeriod(db, editing.id, start, editing.end_date === null ? null : end)
      : addPastPeriod(db, start, end),
    editing ? 'Period updated.' : 'Past period added.',
  );

  const remove = (cycle: CycleRecord) => Alert.alert('Delete this period?', `${formatDate(cycle.start_date)} and its flow entries will be removed. This cannot be undone.`, [
    { text: 'Keep', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => { run(() => deletePeriod(db, cycle.id), 'Period deleted.'); } },
  ]);

  return (
    <Card style={{ gap: 12 }}>
      <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>{editing ? 'Correct period dates' : 'Add a past period'}</Text>
      <Text style={{ color: colors.muted, fontSize: 12 }}>A few past periods make the estimates much more personal.</Text>
      <DateField label="First day" value={start} onChange={setStart} />
      {editing?.end_date === null ? <Text style={{ color: colors.muted }}>Still in progress</Text> : <DateField label="Last day" value={end} onChange={setEnd} />}
      <Pressable hitSlop={6} accessibilityRole="button" disabled={busy} onPress={save} style={{ backgroundColor: colors.plumDark, borderRadius: 14, padding: 14, alignItems: 'center', opacity: busy ? 0.5 : 1 }}>
        <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{editing ? 'Save changes' : 'Add period'}</Text>
      </Pressable>
      {editing ? <Pressable accessibilityRole="button" hitSlop={6} onPress={() => setEditing(null)} style={{ alignItems: 'center', padding: 4 }}><Text style={{ color: colors.muted }}>Cancel editing</Text></Pressable> : null}
      {cycles.map(cycle => (
        <View key={cycle.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 }}>
          <Text style={{ flex: 1, color: colors.ink, fontSize: 13 }}>{formatDate(cycle.start_date)} – {cycle.end_date ? formatDate(cycle.end_date) : 'now'}</Text>
          <Pressable accessibilityRole="button" hitSlop={6} accessibilityLabel={`Edit period ${cycle.start_date}`} onPress={() => { setEditing(cycle); setStart(cycle.start_date); setEnd(cycle.end_date ?? today); }}><Text style={{ color: colors.plum }}>Edit</Text></Pressable>
          <Pressable accessibilityRole="button" hitSlop={6} accessibilityLabel={`Delete period ${cycle.start_date}`} onPress={() => remove(cycle)}><Text style={{ color: colors.blush }}>Delete</Text></Pressable>
        </View>
      ))}
    </Card>
  );
}
