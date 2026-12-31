import { Text, TextInput } from '@/components/Type';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { colors } from '@/constants/theme';
import { addMeal, deleteMeal, updateMeal, listMealsForDate, type MealEntry, type MealType } from '@/features/wellness/mealRepository';

const types: { value: MealType; label: string }[] = [
  { value: 'breakfast', label: 'Breakfast' }, { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' }, { value: 'snack', label: 'Snack' },
];

export function MealJournalCard({ date }: { date: string }) {
  const db = useSQLiteContext();
  const [entries, setEntries] = useState<MealEntry[]>([]);
  const [mealType, setMealType] = useState<MealType>('breakfast');
  const [description, setDescription] = useState('');
  const [time, setTime] = useState('');
  const [editing, setEditing] = useState<number | null>(null);
  useEffect(() => { setEditing(null); setDescription(''); setTime(''); }, [date]);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => setEntries(await listMealsForDate(db, date)), [db, date]);
  useEffect(() => { load().catch(() => Alert.alert('Could not load', 'Meal entries could not be loaded.')); }, [load]);

  async function save() {
    if (busy) return;
    setBusy(true);
    try {
      if (editing) await updateMeal(db, editing, mealType, description, time);
      else await addMeal(db, date, mealType, description, time);
      setEditing(null);
      setDescription('');
      setTime('');
      await load();
    } catch (error) {
      Alert.alert('Could not save meal', error instanceof Error ? error.message : 'Please try again.');
    } finally { setBusy(false); }
  }

  async function remove(id: number) {
    if (busy) return;
    setBusy(true);
    try { await deleteMeal(db, id); await load(); }
    catch (error) { Alert.alert('Could not delete', error instanceof Error ? error.message : 'Please try again.'); }
    finally { setBusy(false); }
  }

  return (
    <Card style={{ gap: 12 }}>
      <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>Meal journal</Text>
      <Text style={{ color: colors.muted, fontSize: 12 }}>Record meals and snacks for {date}. No calorie estimates or diet judgement.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {types.map(item => <Pressable accessibilityRole="button" hitSlop={6} key={item.value} onPress={() => setMealType(item.value)} style={{ backgroundColor: mealType === item.value ? colors.plumDark : colors.lilac, borderRadius: 18, paddingVertical: 9, paddingHorizontal: 11 }}><Text style={{ color: mealType === item.value ? 'white' : colors.plum, fontSize: 12, fontWeight: '600' }}>{item.label}</Text></Pressable>)}
      </View>
      <TextInput value={description} onChangeText={setDescription} maxLength={240} placeholder="What did you eat? (e.g. idli and sambar)" style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 11, padding: 12, color: colors.ink, backgroundColor: colors.background }}/>
      <TextInput value={time} onChangeText={setTime} accessibilityLabel="Meal time" placeholder="Time, optional (13:30)" placeholderTextColor={colors.muted} style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 11, padding: 12, color: colors.ink, backgroundColor: colors.background }}/>
      <Pressable accessibilityRole="button" hitSlop={6} disabled={busy} onPress={save} style={{ backgroundColor: colors.plumDark, borderRadius: 12, padding: 13, alignItems: 'center', opacity: busy ? 0.5 : 1 }}><Text style={{ color: 'white', fontWeight: '700' }}>{busy ? 'Saving…' : editing ? 'Update meal' : 'Add meal'}</Text></Pressable>
      {entries.length ? entries.map(entry => <View key={entry.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 9 }}>
        <View style={{ flex: 1, gap: 2 }}><Text style={{ color: colors.plum, fontSize: 11, fontWeight: '700' }}>{entry.meal_type.toUpperCase()}{entry.time ? ` · ${entry.time}` : ''}</Text><Text style={{ color: colors.ink }}>{entry.description}</Text></View>
        <Pressable hitSlop={12} accessibilityRole="button" accessibilityLabel={'Edit ' + entry.description} onPress={() => { setEditing(entry.id); setMealType(entry.meal_type); setDescription(entry.description); setTime(entry.time ?? ''); }}><Text style={{ color: colors.plum, fontSize: 12 }}>Edit</Text></Pressable>
        <Pressable hitSlop={6} accessibilityRole="button" accessibilityLabel={'Delete ' + entry.description} disabled={busy} onPress={() => remove(entry.id)}><Text style={{ color: colors.muted, fontSize: 12 }}>Remove</Text></Pressable>
      </View>) : <Text style={{ color: colors.muted, fontSize: 13 }}>No meals recorded for this date yet.</Text>}
    </Card>
  );
}
