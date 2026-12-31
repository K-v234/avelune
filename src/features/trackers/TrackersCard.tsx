import { Text, TextInput } from '@/components/Type';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { colors, radius } from '@/constants/theme';
import { formatWater, fromMillilitres, toMillilitres, usePreferences } from '@/design/preferences';
import { useReducedMotion } from '@/design/useReducedMotion';
import { getWellnessForDate } from '@/features/wellness/wellnessRepository';
import type { LocalDate } from '@/lib/date';
import {
  addWater, deleteActivity, deleteSleep, deleteWater, getSleep, getWaterGoal, INTENSITIES, listActivity, listWater,
  saveActivity, saveSleep, saveWaterGoal, sleepMinutes, updateWater, type ActivityLog, type SleepLog, type WaterLog,
} from './trackerRepository';

/** Water, sleep and activity, entry by entry. `onChanged` tells the daily totals to reload. */
export function TrackersCard({ date, version, onChanged }: { date: string; version: number; onChanged: () => void }) {
  const db = useSQLiteContext();
  const [water, setWater] = useState<WaterLog[]>([]);
  const [total, setTotal] = useState(0);
  const [goal, setGoal] = useState<number | null>(null);
  const [goalText, setGoalText] = useState('');
  const [amount, setAmount] = useState('');
  const [editingWater, setEditingWater] = useState<number | null>(null);
  const [sleep, setSleep] = useState<SleepLog | null>(null);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [quality, setQuality] = useState<number | null>(null);
  const [sleepNote, setSleepNote] = useState('');
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [editing, setEditing] = useState<number | undefined>();
  const [type, setType] = useState('');
  const [minutes, setMinutes] = useState('');
  const [intensity, setIntensity] = useState<string>('gentle');
  const level = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  const { waterUnit } = usePreferences();

  const load = useCallback(async () => {
    const [logs, day, savedGoal, night, moves] = await Promise.all([
      listWater(db, date), getWellnessForDate(db, date as LocalDate), getWaterGoal(db), getSleep(db, date), listActivity(db, date),
    ]);
    setWater(logs); setTotal(day?.water_ml ?? 0); setGoal(savedGoal); setGoalText(savedGoal ? String(fromMillilitres(savedGoal)) : ''); setActivities(moves);
    setSleep(night); setStart(night?.start_time ?? ''); setEnd(night?.end_time ?? ''); setQuality(night?.quality ?? null); setSleepNote(night?.note ?? '');
  }, [db, date]);
  useFocusEffect(useCallback(() => { load().catch(() => Alert.alert('Could not load', 'Trackers could not be loaded.')); }, [load, version]));

  const fill = Math.min(1, total / (goal ?? 2000));
  useEffect(() => {
    if (reduced) { level.setValue(fill); return; }
    Animated.timing(level, { toValue: fill, duration: 700, useNativeDriver: false }).start();
  }, [fill, level, reduced]);

  async function run(action: () => Promise<unknown>, after?: () => void) {
    try { await action(); after?.(); await load(); onChanged(); }
    catch (error) { Alert.alert('Could not save', error instanceof Error ? error.message : 'Please try again.'); }
  }
  const input = { borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, padding: 12, color: colors.ink, backgroundColor: colors.surface };
  const button = (label: string, onPress: () => void, selected = true) => (
    <Pressable hitSlop={6} key={label} accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={{ flexGrow: 1, minHeight: 48, paddingHorizontal: 12, justifyContent: 'center', alignItems: 'center', borderRadius: radius.control, backgroundColor: selected ? colors.plumDark : colors.lilac }}>
      <Text style={{ color: selected ? '#FFFFFF' : colors.ink, fontWeight: '700', fontSize: 12 }}>{label}</Text>
    </Pressable>
  );
  const link = (label: string, onPress: () => void, color = colors.blush) => (
    <Pressable hitSlop={6} accessibilityRole="button" onPress={onPress} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 6 }}><Text style={{ color, fontSize: 12 }}>{label}</Text></Pressable>
  );
  const title = (text: string) => <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>{text}</Text>;

  return (
    <>
      <Card style={{ gap: 10 }}>
        {title('Water')}
        <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
          <View accessible accessibilityLabel={`${formatWater(total)}${goal ? ` of ${formatWater(goal)}` : ''}`} style={{ width: 64, height: 100, borderRadius: 14, borderWidth: 2, borderColor: colors.teal, overflow: 'hidden', justifyContent: 'flex-end' }}>
            <Animated.View style={{ height: level.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }), backgroundColor: colors.teal, opacity: 0.6 }} />
          </View>
          <Text style={{ color: colors.ink, fontSize: 24, fontWeight: '800' }}>{formatWater(total)}{goal ? <Text style={{ color: colors.muted, fontSize: 14 }}> / {formatWater(goal)}</Text> : null}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>{[150, 250, 500].map(ml => button(`Add ${formatWater(ml)}`, () => { run(() => addWater(db, ml, date as LocalDate)); }, false))}</View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" accessibilityLabel="Custom water amount" placeholder={waterUnit === 'ml' ? 'Other ml' : 'Other fl oz'} placeholderTextColor={colors.muted} style={[input, { flex: 1 }]} />
          {button(editingWater ? 'Update' : 'Add', () => { run(() => editingWater ? updateWater(db, editingWater, toMillilitres(Number(amount))) : addWater(db, toMillilitres(Number(amount)), date as LocalDate), () => { setAmount(''); setEditingWater(null); }); })}
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput value={goalText} onChangeText={setGoalText} keyboardType="number-pad" accessibilityLabel="Daily water goal" placeholder="Daily goal, optional" placeholderTextColor={colors.muted} style={[input, { flex: 1 }]} />
          {button('Set goal', () => { run(() => saveWaterGoal(db, goalText.trim() ? toMillilitres(Number(goalText)) : null)); }, false)}
        </View>
        {water.map(item => <View key={item.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Text style={{ color: colors.inkSoft }}>{formatWater(item.amount_ml)}</Text>{link('Edit', () => { setEditingWater(item.id); setAmount(String(fromMillilitres(item.amount_ml))); }, colors.plum)}{link('Remove', () => { run(() => deleteWater(db, item.id), () => setEditingWater(null)); })}</View>)}
      </Card>

      <Card style={{ gap: 10 }}>
        {title('Sleep')}
        <Text style={{ color: colors.muted, fontSize: 12 }}>The night you woke up on this date. 24-hour times.</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput value={start} onChangeText={setStart} accessibilityLabel="Fell asleep at" placeholder="Asleep 22:30" placeholderTextColor={colors.muted} style={[input, { flex: 1 }]} />
          <TextInput value={end} onChangeText={setEnd} accessibilityLabel="Woke up at" placeholder="Woke 06:30" placeholderTextColor={colors.muted} style={[input, { flex: 1 }]} />
        </View>
        <Text style={{ color: colors.ink, fontSize: 12 }}>Quality, 1 poor to 5 great</Text>
        <View style={{ flexDirection: 'row', gap: 6 }}>{[1, 2, 3, 4, 5].map(value => button(String(value), () => setQuality(quality === value ? null : value), quality === value))}</View>
        <TextInput value={sleepNote} onChangeText={setSleepNote} maxLength={500} accessibilityLabel="Sleep note" placeholder="Note, optional" placeholderTextColor={colors.muted} style={input} />
        {button('Save sleep', () => { run(() => saveSleep(db, { date, start, end, quality, note: sleepNote })); })}
        {sleep ? <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Text style={{ color: colors.inkSoft }}>Slept {(sleepMinutes(sleep.start_time, sleep.end_time) / 60).toFixed(1)} hrs</Text>{link('Remove sleep', () => { run(() => deleteSleep(db, date)); })}</View> : null}
      </Card>

      <Card style={{ gap: 10 }}>
        {title('Activity')}
        <TextInput value={type} onChangeText={setType} maxLength={60} accessibilityLabel="Activity type" placeholder="Walk, yoga, dance…" placeholderTextColor={colors.muted} style={input} />
        <TextInput value={minutes} onChangeText={setMinutes} keyboardType="number-pad" accessibilityLabel="Activity minutes" placeholder="Minutes" placeholderTextColor={colors.muted} style={input} />
        <View style={{ flexDirection: 'row', gap: 8 }}>{INTENSITIES.map(value => button(value, () => setIntensity(value), intensity === value))}</View>
        {button(editing ? 'Update activity' : 'Save activity', () => { run(() => saveActivity(db, { id: editing, date: activities.find(item => item.id === editing)?.date ?? date, type, minutes: Number(minutes), intensity }), () => { setEditing(undefined); setType(''); setMinutes(''); }); })}
        {activities.map(item => (
          <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ flex: 1, color: colors.inkSoft }}>{item.type} · {item.minutes} min · {item.intensity}</Text>
            {link('Edit', () => { setEditing(item.id); setType(item.type); setMinutes(String(item.minutes)); setIntensity(item.intensity); }, colors.plum)}
            {link('Remove', () => { run(() => deleteActivity(db, item.id)); })}
          </View>
        ))}
      </Card>
    </>
  );
}
