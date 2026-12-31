import { Text, TextInput } from '@/components/Type';
import { useCallback, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { formatDate } from '@/components/DateField';
import { colors, radius } from '@/constants/theme';
import type { Mood } from '@/features/wellness/wellnessRepository';
import { deleteJournal, listJournal, saveJournal, type JournalEntry } from './journalRepository';

const MOODS: [Mood, string][] = [['great', '🤩'], ['good', '🙂'], ['okay', '😌'], ['low', '🥺'], ['difficult', '😣']];

export function JournalCard({ date }: { date: string }) {
  const db = useSQLiteContext();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [editing, setEditing] = useState<JournalEntry | null>(null);
  const [body, setBody] = useState('');
  const [tags, setTags] = useState('');
  const [mood, setMood] = useState<Mood | null>(null);
  const [search, setSearch] = useState('');

  const refresh = useCallback(async () => setEntries(await listJournal(db)), [db]);
  useFocusEffect(useCallback(() => { refresh().catch(() => Alert.alert('Could not load journal', 'Please reopen Avelune.')); }, [refresh]));

  const clear = () => { setEditing(null); setBody(''); setTags(''); setMood(null); };
  async function save() {
    try {
      await saveJournal(db, { id: editing?.id, date: editing?.date ?? date, body, tags, mood });
      clear();
      await refresh();
      Alert.alert('Journal saved', 'Only you can see it, on this phone.');
    } catch (error) { Alert.alert('Could not save', error instanceof Error ? error.message : 'Please try again.'); }
  }
  const remove = (entry: JournalEntry) => Alert.alert('Delete this entry?', 'This cannot be undone.', [
    { text: 'Keep', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => { deleteJournal(db, entry.id).then(() => { if (editing?.id === entry.id) clear(); return refresh(); }).catch(() => Alert.alert('Could not delete', 'Please try again.')); } },
  ]);
  const query = search.trim().toLowerCase();
  const shown = entries.filter(entry => !query || `${entry.body} ${entry.tags}`.toLowerCase().includes(query)).slice(0, 20);
  const input = { borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, padding: 12, color: colors.ink, backgroundColor: colors.surface };

  return (
    <Card style={{ gap: 12 }}>
      <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>Private journal</Text>
      <Text style={{ color: colors.muted, fontSize: 12 }}>{editing ? `Editing ${formatDate(editing.date)}` : `New entry for ${formatDate(date)}`}. Never added to doctor summaries.</Text>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {MOODS.map(([value, emoji]) => (
          <Pressable hitSlop={6} key={value} accessibilityRole="button" accessibilityLabel={`Journal mood ${value}`} accessibilityState={{ selected: mood === value }} onPress={() => setMood(mood === value ? null : value)} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: mood === value ? colors.plumDark : colors.lilac }}>
            <Text style={{ fontSize: 22 }}>{emoji}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput value={body} onChangeText={setBody} multiline maxLength={4000} accessibilityLabel="Journal text" placeholder="What is on your mind?" placeholderTextColor={colors.muted} style={[input, { minHeight: 130, textAlignVertical: 'top' }]} />
      <TextInput value={tags} onChangeText={setTags} accessibilityLabel="Journal tags" placeholder="Tags, separated by commas" placeholderTextColor={colors.muted} style={input} />
      <Pressable hitSlop={6} accessibilityRole="button" onPress={save} style={{ minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: radius.control, backgroundColor: colors.plumDark }}>
        <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{editing ? 'Update entry' : 'Save entry'}</Text>
      </Pressable>
      {editing ? <Pressable hitSlop={6} accessibilityRole="button" onPress={clear} style={{ minHeight: 48, justifyContent: 'center', alignItems: 'center' }}><Text style={{ color: colors.muted }}>Cancel editing</Text></Pressable> : null}
      {entries.length ? <TextInput value={search} onChangeText={setSearch} accessibilityLabel="Search journal" placeholder="Search entries and tags" placeholderTextColor={colors.muted} style={input} /> : null}
      {shown.map(entry => (
        <View key={entry.id} style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, gap: 4 }}>
          <Text style={{ color: colors.plum, fontSize: 12 }}>{formatDate(entry.date)}{entry.mood ? ` · ${MOODS.find(([value]) => value === entry.mood)?.[1]}` : ''}{entry.tags ? ` · ${entry.tags}` : ''}</Text>
          <Text style={{ color: colors.inkSoft, lineHeight: 21 }}>{entry.body}</Text>
          <View style={{ flexDirection: 'row', gap: 24 }}>
            <Pressable hitSlop={6} accessibilityRole="button" onPress={() => { setEditing(entry); setBody(entry.body); setTags(entry.tags); setMood(entry.mood); }} style={{ minHeight: 48, justifyContent: 'center' }}><Text style={{ color: colors.plum }}>Edit</Text></Pressable>
            <Pressable hitSlop={6} accessibilityRole="button" onPress={() => remove(entry)} style={{ minHeight: 48, justifyContent: 'center' }}><Text style={{ color: colors.blush }}>Delete</Text></Pressable>
          </View>
        </View>
      ))}
    </Card>
  );
}
