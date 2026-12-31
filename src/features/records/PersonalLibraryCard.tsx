import { Text, TextInput } from '@/components/Type';
import { useCallback, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { colors } from '@/constants/theme';
import {
  deleteKnowledgeEntry, listKnowledgeEntries, saveKnowledgeEntry,
  type KnowledgeCategory, type KnowledgeEntry,
} from './recordsRepository';

const categories: { value: KnowledgeCategory; label: string }[] = [
  { value: 'body', label: 'My body' },
  { value: 'cycle', label: 'Cycle' },
  { value: 'wellness', label: 'Wellness' },
  { value: 'questions', label: 'Questions' },
  { value: 'other', label: 'Other' },
];

const inputStyle = () => ({ borderWidth: 1, borderColor: colors.line, borderRadius: 11, padding: 11, color: colors.ink, backgroundColor: colors.background });

export function PersonalLibraryCard() {
  const db = useSQLiteContext();
  const [entries, setEntries] = useState<KnowledgeEntry[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [category, setCategory] = useState<KnowledgeCategory>('body');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => setEntries(await listKnowledgeEntries(db)), [db]);
  useFocusEffect(useCallback(() => {
    refresh().catch(() => Alert.alert('Could not load library', 'Your private notes library could not be loaded.'));
  }, [refresh]));

  function clearForm() {
    setEditingId(null);
    setCategory('body');
    setTitle('');
    setContent('');
  }

  function editEntry(item: KnowledgeEntry) {
    setEditingId(item.id);
    setCategory(item.category);
    setTitle(item.title);
    setContent(item.content);
  }

  async function save() {
    if (busy) return;
    setBusy(true);
    try {
      await saveKnowledgeEntry(db, { id: editingId, category, title, content });
      await refresh();
      clearForm();
      Alert.alert('Saved', 'Your note is saved privately on this device.');
    } catch (error) {
      Alert.alert('Could not save note', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function remove(item: KnowledgeEntry) {
    Alert.alert('Delete this note?', 'This note will be permanently removed from your local library.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => {
        void (async () => {
          try {
            await deleteKnowledgeEntry(db, item.id);
            if (editingId === item.id) clearForm();
            await refresh();
          } catch (error) {
            Alert.alert('Could not delete', error instanceof Error ? error.message : 'Please try again.');
          }
        })();
      }},
    ]);
  }

  return (
    <Card style={{ gap: 10 }}>
      <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Personal knowledge library</Text>
      <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>Save your own body notes, cycle observations, wellness reminders and questions. This is your private notebook, not medical guidance.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {categories.map(item => (
          <Pressable hitSlop={6} key={item.value} onPress={() => setCategory(item.value)} accessibilityRole="button" accessibilityState={{ selected: category === item.value }} style={{ backgroundColor: category === item.value ? colors.plumDark : colors.lilac, borderRadius: 17, paddingVertical: 8, paddingHorizontal: 10 }}>
            <Text style={{ color: category === item.value ? '#FFFFFF' : colors.plum, fontSize: 12, fontWeight: '600' }}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput value={title} onChangeText={setTitle} maxLength={100} placeholder="Note title" style={inputStyle()} />
      <TextInput value={content} onChangeText={setContent} maxLength={4000} multiline placeholder="Write something you want to remember…" style={[inputStyle(), { minHeight: 100, textAlignVertical: 'top' }]} />
      <Pressable accessibilityRole="button" hitSlop={6} disabled={busy} onPress={save} style={{ backgroundColor: colors.plumDark, padding: 13, borderRadius: 12, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
        <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{busy ? 'Saving…' : editingId ? 'Update note' : 'Save note'}</Text>
      </Pressable>
      {editingId ? <Pressable accessibilityRole="button" hitSlop={6} onPress={clearForm} style={{ alignItems: 'center', padding: 5 }}><Text style={{ color: colors.plum, fontWeight: '600' }}>Cancel editing</Text></Pressable> : null}
      <View style={{ gap: 8, marginTop: 4 }}>
        <Text style={{ color: colors.ink, fontWeight: '700' }}>Your notes ({entries.length})</Text>
        {entries.length ? entries.map(item => (
          <View key={item.id} style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 9, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Pressable accessibilityRole="button" hitSlop={6} onPress={() => editEntry(item)} style={{ flex: 1, gap: 3 }}>
              <Text style={{ color: colors.plum, fontSize: 10, fontWeight: '700' }}>{categories.find(cat => cat.value === item.category)?.label.toUpperCase()}</Text>
              <Text style={{ color: colors.ink, fontWeight: '600' }}>{item.title}</Text>
              <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={2}>{item.content}</Text>
            </Pressable>
            <Pressable hitSlop={6} accessibilityRole="button" accessibilityLabel={'Delete note ' + item.title} onPress={() => remove(item)}><Text style={{ color: colors.blush, fontSize: 12 }}>Delete</Text></Pressable>
          </View>
        )) : <Text style={{ color: colors.muted, fontSize: 12 }}>No notes yet. Add a note above to start your library.</Text>}
      </View>
    </Card>
  );
}
