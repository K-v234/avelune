import { Text, TextInput } from '@/components/Type';
import { useCallback, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { DateField, formatDate } from '@/components/DateField';
import { colors } from '@/constants/theme';
import { toLocalDate } from '@/lib/date';
import { addNote, deleteNote, listNotes, updateNote, type LoveNote, type NoteWhen } from './notes';

const CHOICES: { value: NoteWhen; label: string }[] = [
  { value: 'any', label: 'Any day' }, { value: 'period', label: 'Period days' }, { value: 'date', label: 'A date' },
];

export function NotesEditorCard() {
  const db = useSQLiteContext();
  const [notes, setNotes] = useState<LoveNote[]>([]);
  const [text, setText] = useState('');
  const [when, setWhen] = useState<NoteWhen>('any');
  const [date, setDate] = useState<string>(toLocalDate(new Date()));
  const [show, setShow] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const visible = notes.filter(note => note.text.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => Number(b.favorite ?? false) - Number(a.favorite ?? false));

  const refresh = useCallback(async () => setNotes(await listNotes(db)), [db]);
  useFocusEffect(useCallback(() => {
    refresh().catch(() => Alert.alert('Could not load notes', 'Please reopen Avelune.'));
    return () => setShow(false);
  }, [refresh]));

  async function run(action: () => Promise<void>) {
    try { await action(); await refresh(); }
    catch (error) { Alert.alert('Could not save note', error instanceof Error ? error.message : 'Please try again.'); }
  }

  return (
    <Card style={{ gap: 12 }}>
      <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Love notes 💌</Text>
      <Text style={{ color: colors.muted, fontSize: 12 }}>Hide little messages here. They appear sealed on the home screen.</Text>
      <TextInput value={text} onChangeText={setText} multiline maxLength={500} placeholder="Write something sweet…" placeholderTextColor={colors.muted} accessibilityLabel="Love note text" style={{ color: colors.ink, borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 12, minHeight: 80, textAlignVertical: 'top' }} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {CHOICES.map(item => (
          <Pressable hitSlop={6} key={item.value} accessibilityRole="button" accessibilityState={{ selected: when === item.value }} onPress={() => setWhen(item.value)} style={{ flex: 1, alignItems: 'center', padding: 10, borderRadius: 12, backgroundColor: when === item.value ? colors.plumDark : colors.lilac }}>
            <Text style={{ color: when === item.value ? '#FFFFFF' : colors.ink, fontSize: 12 }}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      {when === 'date' ? <DateField label="Show on" value={date} onChange={setDate} allowFuture /> : null}
      <Pressable hitSlop={6} accessibilityRole="button" onPress={() => { run(async () => { if (editing) await updateNote(db, editing, { text }); else await addNote(db, text, when, date); setText(''); setEditing(null); }); }} style={{ backgroundColor: colors.plumDark, borderRadius: 14, padding: 13, alignItems: 'center' }}>
        <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{editing ? 'Save changes' : 'Hide this note'}</Text>
      </Pressable>
      {notes.length ? <Pressable accessibilityRole="button" hitSlop={6} onPress={() => setShow(!show)}><Text style={{ color: colors.plum, textAlign: 'center' }}>{show ? 'Hide saved notes' : `Show ${notes.length} saved note(s) (spoils the surprise)`}</Text></Pressable> : null}
      {show ? <TextInput value={search} onChangeText={setSearch} accessibilityLabel="Search notes" placeholder="Search notes" placeholderTextColor={colors.muted} style={{ color: colors.ink, borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 12 }} /> : null}
      {show ? visible.map(note => (
        <View key={note.id} style={{ flexDirection: 'row', gap: 12, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 }}>
          <Text style={{ flex: 1, color: colors.inkSoft }}>{note.when === 'date' && note.date ? formatDate(note.date) : note.when === 'period' ? 'Period days' : 'Any day'}: {note.text}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={note.favorite ? 'Remove favorite' : 'Mark favorite'} hitSlop={12} onPress={() => { run(() => updateNote(db, note.id, { favorite: !note.favorite })); }}><Text style={{ color: colors.blush, fontSize: 18 }}>{note.favorite ? '★' : '☆'}</Text></Pressable>
          <Pressable accessibilityRole="button" hitSlop={12} onPress={() => { setEditing(note.id); setText(note.text); }}><Text style={{ color: colors.plum }}>Edit</Text></Pressable>
          <Pressable accessibilityRole="button" hitSlop={6} accessibilityLabel="Delete note" onPress={() => { run(() => deleteNote(db, note.id)); }}><Text style={{ color: colors.blush }}>Delete</Text></Pressable>
        </View>
      )) : null}
    </Card>
  );
}
