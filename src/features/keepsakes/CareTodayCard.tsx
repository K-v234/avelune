import { useCallback, useState } from 'react';
import { Alert, Share, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { GlassButton, GlassInput } from '@/components/Glass';
import { Text } from '@/components/Type';
import { colors } from '@/constants/theme';
import { toLocalDate } from '@/lib/date';
import { addKeepsake, listKeepsakes, removeKeepsake, setKeepsakeDone, type Keepsake } from './keepsakeRepository';
import { syncMedicineReminders } from './notifications';
import { parseTime } from './dates';

const NEEDS = [
  ['Chocolate', 'Can you get me some chocolate? 🍫'], ['A call', 'Can you call me when you are free?'],
  ['A hug', 'I could really use a hug today.'], ['Some space', 'I need a little quiet time today. It is not about you.'],
  ['Heat and rest', 'I am not feeling great. Resting with a heat pad today.'],
];

/** Opens the phone's share sheet; Avelune itself sends nothing. */
export function TellHimCard() {
  const [open, setOpen] = useState(false);
  return (
    <Card style={{ gap: 10 }}>
      <GlassButton testID="tell-him" label="Tell him what I need" onPress={() => setOpen(!open)} />
      {open ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {NEEDS.map(([label, message]) => <GlassButton key={label} label={label} selected={false} onPress={() => { Share.share({ message }).catch(() => Alert.alert('Could not share', 'Please try again.')); }} />)}
      </View> : null}
    </Card>
  );
}

export function MedicineCard() {
  const db = useSQLiteContext();
  const today = toLocalDate(new Date());
  const [items, setItems] = useState<Keepsake[]>([]);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [time, setTime] = useState('21:00');
  const refresh = useCallback(async () => {
    const list = await listKeepsakes(db, 'medicine');
    setItems(list);
    return list;
  }, [db]);
  useFocusEffect(useCallback(() => { refresh().catch(() => undefined); }, [refresh]));
  const change = (action: () => Promise<void>) => {
    action().then(refresh).then(syncMedicineReminders)
      .then(ok => { if (!ok) Alert.alert('Saved without reminders', 'Allow notifications to be reminded.'); })
      .catch(error => Alert.alert('Could not save', error instanceof Error ? error.message : 'Please try again.'));
  };

  return (
    <Card style={{ gap: 10 }}>
      <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Medicines</Text>
      {items.map(item => {
        const taken = item.date === today && !!item.done;
        return (
          <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}><Text style={{ color: colors.ink }}>{item.title}</Text><Text style={{ color: colors.muted, fontSize: 12 }}>{item.body}</Text></View>
            <GlassButton label={taken ? 'Taken ✓' : 'Take'} selected={!taken} onPress={() => { setKeepsakeDone(db, item.id, !taken, today).then(refresh).catch(() => Alert.alert('Could not save', 'Please try again.')); }} />
            {adding ? <GlassButton label="Remove" selected={false} onPress={() => change(() => removeKeepsake(db, item.id))} /> : null}
          </View>
        );
      })}
      {adding ? <>
        <GlassInput value={name} onChangeText={setName} maxLength={120} accessibilityLabel="Medicine name" placeholder="Medicine or tablet name" />
        <GlassInput value={time} onChangeText={setTime} accessibilityLabel="Reminder time" placeholder="Time, like 21:00" />
        <GlassButton label="Save medicine" onPress={() => change(async () => {
          if (!parseTime(time)) throw new Error('Use a time like 21:00.');
          await addKeepsake(db, 'medicine', name, { body: time.trim() });
          setName('');
        })} />
      </> : null}
      <GlassButton label={adding ? 'Done editing' : 'Add or edit medicines'} selected={false} onPress={() => setAdding(!adding)} />
    </Card>
  );
}
