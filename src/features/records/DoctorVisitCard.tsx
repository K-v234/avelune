import { Text, TextInput } from '@/components/Type';
import { useCallback, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { colors } from '@/constants/theme';
import { toLocalDate } from '@/lib/date';
import {
  deleteDoctorVisit, listDoctorVisits, saveDoctorVisit, type DoctorVisitNote,
} from './recordsRepository';

const inputStyle = () => ({ borderWidth: 1, borderColor: colors.line, borderRadius: 11, padding: 11, color: colors.ink, backgroundColor: colors.background });

export function DoctorVisitCard() {
  const db = useSQLiteContext();
  const [visits, setVisits] = useState<DoctorVisitNote[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [visitDate, setVisitDate] = useState<string>(toLocalDate(new Date()));
  const [followUpDate, setFollowUpDate] = useState('');
  const [clinician, setClinician] = useState('');
  const [reason, setReason] = useState('');
  const [questions, setQuestions] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => setVisits(await listDoctorVisits(db)), [db]);
  useFocusEffect(useCallback(() => {
    refresh().catch(() => Alert.alert('Could not load visits', 'Your doctor visit notes could not be loaded.'));
  }, [refresh]));

  function clearForm() {
    setEditingId(null);
    setVisitDate(toLocalDate(new Date()));
    setFollowUpDate('');
    setClinician('');
    setReason('');
    setQuestions('');
    setNotes('');
  }

  function editVisit(item: DoctorVisitNote) {
    setEditingId(item.id);
    setVisitDate(item.visit_date);
    setFollowUpDate(item.follow_up_date ?? '');
    setClinician(item.clinician ?? '');
    setReason(item.reason ?? '');
    setQuestions(item.questions ?? '');
    setNotes(item.notes ?? '');
  }

  async function save() {
    if (busy) return;
    setBusy(true);
    try {
      await saveDoctorVisit(db, {
        id: editingId, visitDate, followUpDate, clinician, reason, questions, notes,
      });
      await refresh();
      clearForm();
      Alert.alert('Saved', 'Your doctor visit preparation is stored on this device.');
    } catch (error) {
      Alert.alert('Could not save visit', error instanceof Error ? error.message : 'Please check the dates and try again.');
    } finally {
      setBusy(false);
    }
  }

  function remove(item: DoctorVisitNote) {
    Alert.alert('Delete visit notes?', 'This removes the selected doctor visit record from this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => {
        void (async () => {
          try {
            await deleteDoctorVisit(db, item.id);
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
      <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Doctor visit preparation</Text>
      <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>Keep appointment details, questions and your own notes in one private place. These notes stay on this device.</Text>
      <Text style={{ color: colors.ink, fontWeight: '600', fontSize: 12 }}>Visit date · YYYY-MM-DD</Text>
      <TextInput value={visitDate} onChangeText={setVisitDate} placeholder="YYYY-MM-DD" style={inputStyle()} autoCapitalize="none" />
      <TextInput value={clinician} onChangeText={setClinician} maxLength={120} placeholder="Clinician or clinic (optional)" style={inputStyle()} />
      <TextInput value={reason} onChangeText={setReason} maxLength={500} placeholder="What would you like to discuss?" style={inputStyle()} />
      <TextInput value={questions} onChangeText={setQuestions} maxLength={2000} multiline placeholder="Questions to ask (optional)" style={[inputStyle(), { minHeight: 76, textAlignVertical: 'top' }]} />
      <TextInput value={notes} onChangeText={setNotes} maxLength={4000} multiline placeholder="Notes from the visit or personal observations" style={[inputStyle(), { minHeight: 88, textAlignVertical: 'top' }]} />
      <Text style={{ color: colors.ink, fontWeight: '600', fontSize: 12 }}>Follow-up date · optional</Text>
      <TextInput value={followUpDate} onChangeText={setFollowUpDate} placeholder="YYYY-MM-DD" style={inputStyle()} autoCapitalize="none" />
      <Pressable accessibilityRole="button" hitSlop={6} disabled={busy} onPress={save} style={{ backgroundColor: colors.plumDark, padding: 13, borderRadius: 12, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
        <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{busy ? 'Saving…' : editingId ? 'Update visit preparation' : 'Save visit preparation'}</Text>
      </Pressable>
      {editingId ? <Pressable accessibilityRole="button" hitSlop={6} onPress={clearForm} style={{ alignItems: 'center', padding: 5 }}><Text style={{ color: colors.plum, fontWeight: '600' }}>Cancel editing</Text></Pressable> : null}
      <View style={{ gap: 8, marginTop: 4 }}>
        <Text style={{ color: colors.ink, fontWeight: '700' }}>Saved visits</Text>
        {visits.length ? visits.map(item => (
          <View key={item.id} style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 9, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Pressable accessibilityRole="button" hitSlop={6} onPress={() => editVisit(item)} style={{ flex: 1, gap: 3 }}>
              <Text style={{ color: colors.ink, fontWeight: '600' }}>{item.visit_date}{item.clinician ? ' · ' + item.clinician : ''}</Text>
              <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={2}>{item.reason || item.questions || 'Open visit preparation'}</Text>
              {item.follow_up_date ? <Text style={{ color: colors.plum, fontSize: 11 }}>Follow-up: {item.follow_up_date}</Text> : null}
            </Pressable>
            <Pressable hitSlop={6} accessibilityRole="button" accessibilityLabel="Delete visit record" onPress={() => remove(item)}><Text style={{ color: colors.blush, fontSize: 12 }}>Delete</Text></Pressable>
          </View>
        )) : <Text style={{ color: colors.muted, fontSize: 12 }}>Your saved appointment notes will appear here.</Text>}
      </View>
    </Card>
  );
}
