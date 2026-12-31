import { formatWater } from '@/design/preferences';
import { Text, TextInput } from '@/components/Type';
import { useCallback, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { colors } from '@/constants/theme';
import type { LocalDate } from '@/lib/date';
import { addWater, getWellnessForDate, saveWellness, type Mood } from '@/features/wellness/wellnessRepository';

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

  const load = useCallback(async () => {
    const record = await getWellnessForDate(db, date as LocalDate);
    setMood(record?.mood ?? null);
    setEnergy(record?.energy == null ? '' : String(record.energy));
    setStress(record?.stress == null ? '' : String(record.stress));
    setWater(String(record?.water_ml ?? 0));
    setSleep(record?.sleep_minutes == null ? '' : String(record.sleep_minutes));
    setActivity(record?.activity_minutes == null ? '' : String(record.activity_minutes));
    setNote(record?.note ?? '');
  }, [db, date]);

  useFocusEffect(useCallback(() => { load().catch(() => Alert.alert('Could not load', 'Wellness entry could not be loaded.')); }, [load, version]));

  async function save() {
    if (busy) return;
    setBusy(true);
    try {
      const energyValue = numericValue(energy);
      const stressValue = numericValue(stress);
      const sleepValue = numericValue(sleep);
      const activityValue = numericValue(activity);
      const waterValue = numericValue(water);
      if (energy.trim() && energyValue === null) throw new Error('Energy must be a whole number.');
      if (stress.trim() && stressValue === null) throw new Error('Stress must be a whole number.');
      if (sleep.trim() && sleepValue === null) throw new Error('Sleep must be whole minutes.');
      if (activity.trim() && activityValue === null) throw new Error('Activity must be whole minutes.');
      if (waterValue === null) throw new Error('Water must be a whole number of millilitres.');
      await saveWellness(db, { date: date as LocalDate, mood, energy: energyValue, stress: stressValue, waterMl: waterValue, sleepMinutes: sleepValue, activityMinutes: activityValue, note });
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
      setWater(String(total));
      onChanged?.();
    } catch (error) {
      Alert.alert('Could not add water', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const fieldStyle = { borderWidth: 1, borderColor: colors.line, borderRadius: 11, padding: 11, color: colors.ink, backgroundColor: colors.background, minWidth: 0 as const };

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
          <TextInput value={energy} onChangeText={setEnergy} keyboardType="number-pad" placeholder="1–5" style={fieldStyle}/>
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={{ color: colors.ink, fontSize: 12, fontWeight: '600' }}>Stress (1–5)</Text>
          <TextInput value={stress} onChangeText={setStress} keyboardType="number-pad" placeholder="1–5" style={fieldStyle}/>
        </View>
      </View>
      <View style={{ gap: 7 }}>
        <Text style={{ color: colors.ink, fontWeight: '600' }}>Water · {formatWater(Number(water) || 0)}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[150, 250, 500].map(amount => <Pressable accessibilityRole="button" hitSlop={6} key={amount} disabled={busy} onPress={() => quickWater(amount)} style={{ backgroundColor: colors.lilac, borderRadius: 12, padding: 10, opacity: busy ? 0.5 : 1 }}><Text style={{ color: colors.plum, fontSize: 12, fontWeight: '600' }}>+{formatWater(amount)}</Text></Pressable>)}
        </View>
        <TextInput value={water} onChangeText={setWater} keyboardType="number-pad" placeholder="Total millilitres" style={fieldStyle}/>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={{ color: colors.ink, fontSize: 12, fontWeight: '600' }}>Sleep (minutes)</Text>
          <TextInput value={sleep} onChangeText={setSleep} keyboardType="number-pad" placeholder="e.g. 480" style={fieldStyle}/>
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={{ color: colors.ink, fontSize: 12, fontWeight: '600' }}>Activity (minutes)</Text>
          <TextInput value={activity} onChangeText={setActivity} keyboardType="number-pad" placeholder="e.g. 30" style={fieldStyle}/>
        </View>
      </View>
      <Text style={{ color: colors.ink, fontWeight: '600' }}>A note (optional)</Text>
      <TextInput value={note} onChangeText={setNote} multiline maxLength={500} placeholder="Anything you'd like to remember…" style={[fieldStyle, { minHeight: 76, textAlignVertical: 'top' }]}/>
      <Pressable accessibilityRole="button" hitSlop={6} disabled={busy} onPress={save} style={{ backgroundColor: colors.plumDark, borderRadius: 13, padding: 14, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
        <Text style={{ color: 'white', fontWeight: '700' }}>{busy ? 'Saving…' : 'Save daily check-in'}</Text>
      </Pressable>
      <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16 }}>Wellness logs are personal observations, not medical measurements or recommendations.</Text>
    </Card>
  );
}
