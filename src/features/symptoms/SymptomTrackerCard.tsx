import { Text, TextInput } from '@/components/Type';
import { useCallback, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { colors } from '@/constants/theme';
import {
  deleteSymptom, listSymptomsForDate, saveSymptom, SYMPTOMS,
  SYMPTOM_LABELS, type Symptom, type SymptomEntry,
} from './symptomRepository';
import { BodyMap } from './BodyMap';
import { regionLabel } from './bodyRegions';

const severityLabels = ['Very mild', 'Mild', 'Moderate', 'Strong', 'Severe'];

export function SymptomTrackerCard({ date }: { date: string }) {
  const db = useSQLiteContext();
  const [entries, setEntries] = useState<SymptomEntry[]>([]);
  const [selected, setSelected] = useState<Symptom>('cramps');
  const [severity, setSeverity] = useState(5);
  const [note, setNote] = useState('');
  const [location, setLocation] = useState<string | null>(null);
  const [duration, setDuration] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const next = await listSymptomsForDate(db, date);
    setEntries(next);
  }, [db, date]);

  useFocusEffect(useCallback(() => {
    refresh().catch(() => Alert.alert('Could not load symptoms', 'Your symptom entries could not be loaded.'));
  }, [refresh]));

  const existing = entries.find(entry => entry.symptom === selected);

  function chooseSymptom(symptom: Symptom) {
    setSelected(symptom);
    const entry = entries.find(item => item.symptom === symptom);
    setSeverity(entry?.severity ?? 5);
    setNote(entry?.note ?? '');
    setLocation(entry?.location ?? null);
    setDuration(entry?.duration_minutes ? String(entry.duration_minutes) : '');
  }

  async function save() {
    if (busy) return;
    setBusy(true);
    try {
      await saveSymptom(db, { date, symptom: selected, severity, note, location, durationMinutes: duration.trim() ? Number(duration) : null });
      await refresh();
      Alert.alert('Saved', SYMPTOM_LABELS[selected] + ' has been recorded for ' + date + '.');
    } catch (error) {
      Alert.alert('Could not save symptom', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function remove(entry: SymptomEntry) {
    Alert.alert('Remove symptom?', `Remove ${SYMPTOM_LABELS[entry.symptom]} from ${date}?`, [
      { text: 'Keep', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => {
        void (async () => {
          try {
            await deleteSymptom(db, entry.id);
            if (selected === entry.symptom) { setSeverity(3); setNote(''); setLocation(null); setDuration(''); }
            await refresh();
          } catch (error) {
            Alert.alert('Could not remove', error instanceof Error ? error.message : 'Please try again.');
          }
        })();
      }},
    ]);
  }

  return (
    <Card style={{ gap: 12 }}>
      <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>Body journal · symptoms</Text>
      <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>Record what you notice on {date}. Choose a symptom to add or edit its severity. This is a personal log, not a diagnosis.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {SYMPTOMS.map(symptom => (
          <Pressable hitSlop={6} key={symptom} accessibilityRole="button" accessibilityState={{ selected: selected === symptom }} onPress={() => chooseSymptom(symptom)} style={{ backgroundColor: selected === symptom ? colors.plumDark : colors.lilac, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 18 }}>
            <Text style={{ color: selected === symptom ? '#FFFFFF' : colors.plum, fontSize: 12, fontWeight: '600' }}>{SYMPTOM_LABELS[symptom]}{entries.some(entry => entry.symptom === symptom) ? ' ✓' : ''}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={{ color: colors.ink, fontWeight: '600' }}>How strong was it?</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(value => (
          <Pressable hitSlop={6} key={value} onPress={() => setSeverity(value)} accessibilityRole="button" accessibilityState={{ selected: severity === value }} style={{ flexBasis: '17%', flexGrow: 1,  paddingVertical: 10, borderRadius: 11, alignItems: 'center', backgroundColor: severity === value ? colors.plumDark : colors.lilac }}>
            <Text style={{ color: severity === value ? '#FFFFFF' : colors.plum, fontWeight: '700' }}>{value}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={{ color: colors.muted, fontSize: 11 }}>{severityLabels[Math.ceil(severity / 2) - 1]}</Text>
      <Text style={{ color: colors.ink, fontWeight: '600' }}>Where? (optional)</Text>
      <BodyMap value={location} onChange={setLocation} />
      <TextInput value={duration} onChangeText={setDuration} keyboardType="number-pad" maxLength={4} accessibilityLabel="Symptom duration in minutes" placeholder="How long, in minutes (optional)" placeholderTextColor={colors.muted} style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 11, padding: 12, color: colors.ink, backgroundColor: colors.background }} />
      <TextInput value={note} onChangeText={setNote} maxLength={500} multiline placeholder="Optional note: when it started, what helped, or anything you want to remember…" placeholderTextColor={colors.muted} style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 11, padding: 12, minHeight: 68, textAlignVertical: 'top', color: colors.ink, backgroundColor: colors.background }} />
      <Pressable accessibilityRole="button" hitSlop={6} disabled={busy} onPress={save} style={{ backgroundColor: colors.plumDark, padding: 13, borderRadius: 12, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
        <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{busy ? 'Saving…' : existing ? 'Update symptom entry' : 'Save symptom entry'}</Text>
      </Pressable>
      {entries.length ? (
        <View style={{ gap: 8 }}>
          <Text style={{ color: colors.ink, fontWeight: '700' }}>Recorded today</Text>
          {entries.map(entry => (
            <View key={entry.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 9 }}>
              <Pressable accessibilityRole="button" hitSlop={6} onPress={() => chooseSymptom(entry.symptom)} style={{ flex: 1, gap: 3 }}>
                <Text style={{ color: colors.ink, fontWeight: '600' }}>{SYMPTOM_LABELS[entry.symptom]} · {entry.severity}/10{regionLabel(entry.location ?? null) ? ` · ${regionLabel(entry.location ?? null)}` : ''}{entry.duration_minutes ? ` · ${entry.duration_minutes} min` : ''}</Text>
                {entry.note ? <Text style={{ color: colors.muted, fontSize: 12 }}>{entry.note}</Text> : null}
              </Pressable>
              <Pressable hitSlop={6} accessibilityRole="button" accessibilityLabel={'Remove ' + SYMPTOM_LABELS[entry.symptom]} onPress={() => remove(entry)}><Text style={{ color: colors.blush, fontSize: 12 }}>Remove</Text></Pressable>
            </View>
          ))}
        </View>
      ) : <Text style={{ color: colors.muted, fontSize: 12 }}>No symptoms recorded for this date.</Text>}
    </Card>
  );
}
