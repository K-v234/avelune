import { formatDate } from '@/components/DateField';
import { GlassButton, GlassInput } from '@/components/Glass';
import { fromMillilitres, toMillilitres, usePreferences } from '@/design/preferences';
import { formatWater } from '@/design/preferences';
import { Text } from '@/components/Type';
import { useCallback, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { colors } from '@/constants/theme';
import type { LocalDate } from '@/lib/date';
import { addWater, clearWellnessEntry, getWellnessForDate, saveWellness, type Mood } from '@/features/wellness/wellnessRepository';

const moodOptions: { value: Mood; label: string }[] = [
  { value: 'great', label: '😊 Great' }, { value: 'good', label: '🙂 Good' },
  { value: 'okay', label: '😐 Okay' }, { value: 'low', label: '😔 Low' },
  { value: 'difficult', label: '🌧 Difficult' },
];

function numericValue(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
}

export function DailyWellnessCard({ date, version = 0, onChanged }: { date: string; version?: number; onChanged?: () => void }) {
  const db = useSQLiteContext();
  const [mood, setMood] = useState<Mood | null>(null);
  const [energy, setEnergy] = useState('');
  const [stress, setStress] = useState('');
  const [water, setWater] = useState('0');
  const [sleep, setSleep] = useState('');
  const [activity, setActivity] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [storedMl, setStoredMl] = useState(0);
  const [saved, setSaved] = useState(false);
  const { waterUnit } = usePreferences();

  function showWater(ml: number) { setStoredMl(ml); setWater(String(fromMillilitres(ml))); }

  const load = useCallback(async () => {
    const record = await getWellnessForDate(db, date as LocalDate);
    setMood(record?.mood ?? null);
    setEnergy(record?.energy == null ? '' : String(record.energy));
    setStress(record?.stress == null ? '' : String(record.stress));
    showWater(record?.water_ml ?? 0);
    setSaved(!!record && (record.mood ?? record.energy ?? record.stress ?? record.sleep_minutes ?? record.activity_minutes ?? record.note) != null);
    setSleep(record?.sleep_minutes == null ? '' : String(record.sleep_minutes));
    setActivity(record?.activity_minutes == null ? '' : String(record.activity_minutes));
    setNote(record?.note ?? '');
  }, [db, date, waterUnit]);

  useFocusEffect(useCallback(() => { load().catch(() => Alert.alert('Could not load', 'Wellness entry could not be loaded.')); }, [load, version]));

  async function save() {
    if (busy) return;
    setBusy(true);
    try {
      const energyValue = numericValue(energy);
      const stressValue = numericValue(stress);
      const sleepValue = numericValue(sleep);
      const activityValue = numericValue(activity);
      // An untouched field keeps the exact stored amount, so unit rounding never changes it.
      const typed = Number(water);
      const waterValue = water === String(fromMillilitres(storedMl)) ? storedMl : water.trim() && Number.isFinite(typed) ? toMillilitres(typed) : null;
      if (energy.trim() && energyValue === null) throw new Error('Energy must be a whole number.');
      if (stress.trim() && stressValue === null) throw new Error('Stress must be a whole number.');
      if (sleep.trim() && sleepValue === null) throw new Error('Sleep must be whole minutes.');
      if (activity.trim() && activityValue === null) throw new Error('Activity must be whole minutes.');
      if (waterValue === null || !Number.isInteger(waterValue)) throw new Error(waterUnit === 'ml' ? 'Water must be a whole number of millilitres.' : 'Water must be a number of fluid ounces.');
      await saveWellness(db, { date: date as LocalDate, mood, energy: energyValue, stress: stressValue, waterMl: waterValue, sleepMinutes: sleepValue, activityMinutes: activityValue, note });
      showWater(waterValue);
      setSaved(true);
      onChanged?.();
      Alert.alert('Saved', 'Your wellness check-in is saved on this device.');
    } catch (error) {
      Alert.alert('Could not save', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function quickWater(amount: number) {
    if (busy) return;
    setBusy(true);
    try {
      const total = await addWater(db, amount, date as LocalDate);
      showWater(total);
      onChanged?.();
    } catch (error) {
      Alert.alert('Could not add water', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function confirmClear() {
    Alert.alert('Clear this day?', `Mood, energy, stress, sleep, activity and the note for ${formatDate(date)} are removed. Water stays.`, [
      { text: 'Keep', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: () => { clearWellnessEntry(db, date).then(load).then(() => onChanged?.()).catch(() => Alert.alert('Could not clear', 'Please try again.')); } },
    ]);
  }


  return (
    <Card style={{ gap: 13 }}>
      <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>Daily wellness</Text>
      <Text style={{ color: colors.muted, fontSize: 12 }}>A small check-in for {date}. Every field is optional.</Text>
      <Text style={{ color: colors.ink, fontWeight: '600' }}>How are you feeling?</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {moodOptions.map(option => (
          <Pressable hitSlop={6} key={option.value} accessibilityRole="button" accessibilityState={{ selected: mood === option.value }} onPress={() => setMood(current => current === option.value ? null : option.value)} style={{ paddingVertical: 9, paddingHorizontal: 10, borderRadius: 18, backgroundColor: mood === option.value ? colors.plumDark : colors.lilac }}>
            <Text style={{ color: mood === option.value ? 'white' : colors.plum, fontSize: 12, fontWeight: '600' }}>{option.label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={{ color: colors.ink, fontSize: 12, fontWeight: '600' }}>Energy (1–5)</Text>
          <GlassInput value={energy} onChangeText={setEnergy} keyboardType="number-pad" placeholder="1–5"/>
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={{ color: colors.ink, fontSize: 12, fontWeight: '600' }}>Stress (1–5)</Text>
          <GlassInput value={stress} onChangeText={setStress} keyboardType="number-pad" placeholder="1–5"/>
        </View>
      </View>
      <View style={{ gap: 7 }}>
        <Text style={{ color: colors.ink, fontWeight: '600' }}>Water · {formatWater(storedMl)}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[150, 250, 500].map(amount => <Pressable accessibilityRole="button" hitSlop={6} key={amount} disabled={busy} onPress={() => quickWater(amount)} style={{ backgroundColor: colors.lilac, borderRadius: 12, padding: 10, opacity: busy ? 0.5 : 1 }}><Text style={{ color: colors.plum, fontSize: 12, fontWeight: '600' }}>+{formatWater(amount)}</Text></Pressable>)}
        </View>
        <GlassInput value={water} onChangeText={setWater} keyboardType="decimal-pad" accessibilityLabel="Total water" placeholder={waterUnit === 'ml' ? 'Total millilitres' : 'Total fl oz'}/>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={{ color: colors.ink, fontSize: 12, fontWeight: '600' }}>Sleep (minutes)</Text>
          <GlassInput value={sleep} onChangeText={setSleep} keyboardType="number-pad" placeholder="e.g. 480"/>
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={{ color: colors.ink, fontSize: 12, fontWeight: '600' }}>Activity (minutes)</Text>
          <GlassInput value={activity} onChangeText={setActivity} keyboardType="number-pad" placeholder="e.g. 30"/>
        </View>
      </View>
      <Text style={{ color: colors.ink, fontWeight: '600' }}>A note (optional)</Text>
      <GlassInput value={note} onChangeText={setNote} multiline maxLength={500} placeholder="Anything you'd like to remember…" style={{ minHeight: 76, textAlignVertical: 'top' }}/>
      <GlassButton label={busy ? 'Saving…' : 'Save daily check-in'} disabled={busy} onPress={save} />
      {saved ? <GlassButton label="Clear this day's entry" selected={false} disabled={busy} onPress={confirmClear} /> : null}
      <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16 }}>Wellness logs are personal observations, not medical measurements or recommendations.</Text>
    </Card>
  );
}
