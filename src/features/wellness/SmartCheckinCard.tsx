import { Text, TextInput } from '@/components/Type';
import { useCallback, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { colors } from '@/constants/theme';
import type { Mood } from './wellnessRepository';
import { CHECKIN_SLOTS, currentSlot, deleteMoodCheckin, listMoodCheckinsForDate, saveMoodCheckin, type CheckinSlot, type MoodCheckin } from './moodCheckinRepository';

const moods: { value: Mood; label: string }[] = [
  { value: 'great', label: '😊 Great' }, { value: 'good', label: '🙂 Good' },
  { value: 'okay', label: '😐 Okay' }, { value: 'low', label: '😔 Low' },
  { value: 'difficult', label: '🌧 Difficult' },
];
function score(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) throw new Error('Energy and stress scores must be whole numbers.');
  return parsed;
}
export function SmartCheckinCard({ date }: { date: string }) {
  const db = useSQLiteContext();
  const [rows, setRows] = useState<MoodCheckin[]>([]);
  const [slot, setSlot] = useState<CheckinSlot>(() => currentSlot(new Date().getHours()));
  const [mood, setMood] = useState<Mood | null>(null);
  const [energy, setEnergy] = useState('');
  const [stress, setStress] = useState('');
  const [note, setNote] = useState('');
  const [intensity, setIntensity] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const hydrate = useCallback((selected: CheckinSlot, entries: MoodCheckin[]) => {
    const entry = entries.find(item => item.slot === selected);
    setMood(entry?.mood ?? null); setEnergy(entry?.energy == null ? '' : String(entry.energy));
    setStress(entry?.stress == null ? '' : String(entry.stress)); setNote(entry?.note ?? ''); setIntensity(entry?.intensity ?? null);
  }, []);
  const refresh = useCallback(async () => {
    const entries = await listMoodCheckinsForDate(db, date);
    setRows(entries); hydrate(slot, entries);
  }, [db, date, slot, hydrate]);
  useFocusEffect(useCallback(() => {
    refresh().catch(() => Alert.alert('Could not load check-ins', 'Your mood check-ins could not be loaded.'));
  }, [refresh]));

  function selectSlot(next: CheckinSlot) { setSlot(next); hydrate(next, rows); }
  async function save() {
    if (busy) return;
    if (!mood) { Alert.alert('Choose your mood', 'Select how you feel. Energy and stress are optional.'); return; }
    setBusy(true);
    try {
      await saveMoodCheckin(db, { date, slot, mood, energy: score(energy), stress: score(stress), note, intensity });
      await refresh();
      Alert.alert('Check-in saved', `${CHECKIN_SLOTS.find(item => item.value === slot)?.label} check-in saved on this device.`);
    } catch (error) { Alert.alert('Could not save check-in', error instanceof Error ? error.message : 'Please try again.'); }
    finally { setBusy(false); }
  }
  function remove() {
    const entry = rows.find(item => item.slot === slot);
    if (!entry) return;
    Alert.alert('Remove this check-in?', 'This removes only the selected time slot for this date.', [
      { text: 'Keep', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => {
        void (async () => {
          setBusy(true);
          try { await deleteMoodCheckin(db, entry.id); await refresh(); }
          catch (error) { Alert.alert('Could not remove check-in', error instanceof Error ? error.message : 'Please try again.'); }
          finally { setBusy(false); }
        })();
      }},
    ]);
  }
  const label = CHECKIN_SLOTS.find(item => item.value === slot)?.label ?? 'Check-in';
  const exists = rows.some(item => item.slot === slot);

  return <Card style={{ gap: 12 }}>
    <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>Smart check-in</Text>
    <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>Four small moments across the day. Each slot saves separately, and you can edit it later.</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
      {CHECKIN_SLOTS.map(item => {
        const selected = item.value === slot;
        const recorded = rows.some(row => row.slot === item.value);
        return <Pressable hitSlop={6} key={item.value} testID={`checkin-slot-${item.value}`} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => selectSlot(item.value)} style={{ backgroundColor: selected ? colors.plumDark : colors.lilac, borderRadius: 14, padding: 10, minWidth: '46%' }}>
          <Text style={{ color: selected ? '#FFFFFF' : colors.plum, fontSize: 12, fontWeight: '700' }}>{item.label}{recorded ? ' ✓' : ''}</Text>
          <Text style={{ color: selected ? '#FFFFFFCC' : colors.muted, fontSize: 10 }}>{item.time}</Text>
        </Pressable>;
      })}
    </View>
    <Text style={{ color: colors.ink, fontWeight: '600' }}>{label} · {date}</Text>
    <Text style={{ color: colors.ink, fontWeight: '600' }}>How are you feeling?</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
      {moods.map(item => <Pressable hitSlop={6} key={item.value} accessibilityRole="button" accessibilityState={{ selected: mood === item.value }} onPress={() => setMood(item.value)} style={{ padding: 9, borderRadius: 18, backgroundColor: mood === item.value ? colors.plumDark : colors.lilac }}>
        <Text style={{ color: mood === item.value ? '#FFFFFF' : colors.plum, fontSize: 12, fontWeight: '600' }}>{item.label}</Text>
      </Pressable>)}
    </View>
    <Text style={{ color: colors.ink, fontSize: 12 }}>How intense is that feeling? (optional)</Text>
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {[1, 2, 3, 4, 5].map(value => <Pressable hitSlop={6} key={value} accessibilityRole="button" accessibilityLabel={`Mood intensity ${value}`} accessibilityState={{ selected: intensity === value }} onPress={() => setIntensity(intensity === value ? null : value)} style={{ flex: 1, minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 12, backgroundColor: intensity === value ? colors.plumDark : colors.lilac }}><Text style={{ color: intensity === value ? '#FFFFFF' : colors.ink }}>{value}</Text></Pressable>)}
    </View>
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View style={{ flex: 1, gap: 5 }}>
        <Text style={{ color: colors.ink, fontSize: 12, fontWeight: '600' }}>Energy (1–5)</Text>
        <TextInput value={energy} onChangeText={setEnergy} keyboardType="number-pad" placeholder="Optional" placeholderTextColor={colors.muted} style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 11, padding: 10, color: colors.ink }} />
      </View>
      <View style={{ flex: 1, gap: 5 }}>
        <Text style={{ color: colors.ink, fontSize: 12, fontWeight: '600' }}>Stress (1–5)</Text>
        <TextInput value={stress} onChangeText={setStress} keyboardType="number-pad" placeholder="Optional" placeholderTextColor={colors.muted} style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 11, padding: 10, color: colors.ink }} />
      </View>
    </View>
    <TextInput value={note} onChangeText={setNote} maxLength={500} multiline placeholder="Optional note for this moment…" placeholderTextColor={colors.muted} style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 11, padding: 11, minHeight: 62, textAlignVertical: 'top', color: colors.ink }} />
    <Pressable accessibilityRole="button" hitSlop={6} testID="save-smart-checkin" disabled={busy} onPress={save} style={{ backgroundColor: colors.plumDark, borderRadius: 12, padding: 13, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
      <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{busy ? 'Saving…' : exists ? 'Update ' + label.toLowerCase() : 'Save ' + label.toLowerCase()}</Text>
    </Pressable>
    {exists ? <Pressable accessibilityRole="button" hitSlop={6} onPress={remove} style={{ alignItems: 'center', padding: 4 }}><Text style={{ color: colors.blush, fontSize: 12 }}>Remove this time slot</Text></Pressable> : null}
    <Text style={{ color: colors.muted, fontSize: 11 }}>{rows.length} of 4 time slots recorded for this date. Entries stay on this device.</Text>
  </Card>;
}
