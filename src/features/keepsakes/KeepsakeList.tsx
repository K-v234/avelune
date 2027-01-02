import { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { DateField, formatDate } from '@/components/DateField';
import { GlassButton, GlassInput } from '@/components/Glass';
import { Text } from '@/components/Type';
import { colors } from '@/constants/theme';
import { toLocalDate } from '@/lib/date';
import { daysUntilNext } from './dates';
import { addKeepsake, listKeepsakes, removeKeepsake, setKeepsakeDone, type Keepsake, type KeepsakeKind } from './keepsakeRepository';

const COPY = {
  letter: { name: 'When should she open it? (e.g. when you miss me)', body: 'Your words', empty: 'No letters yet. Write one for a hard day.', add: 'Seal this letter' },
  wish: { name: 'Something you want or crave', body: null, empty: 'Nothing on the list yet.', add: 'Add wish' },
  bag: { name: 'Item to keep in your bag', body: null, empty: 'Add what you never want to forget.', add: 'Add item' },
  special: { name: 'What is the day?', body: null, empty: 'No special days yet.', add: 'Add day' },
} as const;

export function KeepsakeList({ kind }: { kind: Exclude<KeepsakeKind, 'medicine' | 'relief'> }) {
  const db = useSQLiteContext();
  const today = toLocalDate(new Date());
  const [items, setItems] = useState<Keepsake[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [date, setDate] = useState<string>(today);
  const [open, setOpen] = useState<number | null>(null);
  const copy = COPY[kind];
  const refresh = useCallback(async () => setItems(await listKeepsakes(db, kind)), [db, kind]);
  useFocusEffect(useCallback(() => { refresh().catch(() => Alert.alert('Could not load', 'Please try again.')); }, [refresh]));

  const run = (action: () => Promise<void>) => { action().then(refresh).catch(error => Alert.alert('Could not save', error instanceof Error ? error.message : 'Please try again.')); };
  const checkable = kind === 'wish' || kind === 'bag';

  return (
    <View style={{ gap: 12 }}>
      {items.length ? items.map(item => (
        <Card key={item.id} style={{ gap: 8 }}>
          <Text style={{ color: colors.ink, fontSize: 16, fontWeight: '700' }}>{kind === 'letter' ? `Open ${item.title}` : `${item.done ? '✓ ' : ''}${item.title}`}</Text>
          {kind === 'special' && item.date ? <Text style={{ color: colors.muted }}>{formatDate(item.date)} · {daysUntilNext(item.date, today) === 0 ? 'Today' : `in ${daysUntilNext(item.date, today)} days`}</Text> : null}
          {kind === 'letter' && open === item.id ? <Text style={{ color: colors.inkSoft, lineHeight: 22 }}>{item.body}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {kind === 'letter' ? <GlassButton label={open === item.id ? 'Close letter' : 'Open letter'} onPress={() => setOpen(open === item.id ? null : item.id)} style={{ flex: 1 }} /> : null}
            {checkable ? <GlassButton label={item.done ? 'Undo' : 'Got it'} onPress={() => run(() => setKeepsakeDone(db, item.id, !item.done))} style={{ flex: 1 }} /> : null}
            <GlassButton label="Remove" selected={false} onPress={() => Alert.alert('Remove this?', item.title, [{ text: 'Keep', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => run(() => removeKeepsake(db, item.id)) }])} />
          </View>
        </Card>
      )) : <Text style={{ color: colors.muted }}>{copy.empty}</Text>}
      <Card style={{ gap: 10 }}>
        <GlassInput value={title} onChangeText={setTitle} maxLength={120} accessibilityLabel={copy.name} placeholder={copy.name} />
        {copy.body ? <GlassInput value={body} onChangeText={setBody} maxLength={2000} multiline accessibilityLabel={copy.body} placeholder={copy.body} style={{ minHeight: 110, textAlignVertical: 'top' }} /> : null}
        {kind === 'special' ? <DateField label="Date" value={date} onChange={setDate} allowFuture /> : null}
        <GlassButton label={copy.add} onPress={() => run(async () => { await addKeepsake(db, kind, title, { body, date: kind === 'special' ? date : null }); setTitle(''); setBody(''); })} />
      </Card>
    </View>
  );
}
