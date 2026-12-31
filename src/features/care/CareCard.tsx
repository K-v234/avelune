import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, Vibration, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { withSerializedTransaction } from '@/database/transactions';
import { Card } from '@/components/Card';
import { Bouncy } from '@/components/Motion';
import { colors } from '@/constants/theme';
import { PAIN_WARNING, ROUTINES, type Routine } from './routines';

/** Guided comfort routines with a timer for each step. */
export function CareCard() {
  const [routine, setRoutine] = useState<Routine | null>(null);
  const [index, setIndex] = useState(0);
  const [left, setLeft] = useState(0);
  const step = routine?.steps[index];
  const db = useSQLiteContext();
  const [saved, setSaved] = useState<{ favorites: string[]; notes: Record<string, string> }>({ favorites: [], notes: {} });
  useEffect(() => {
    db.getFirstAsync<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', 'comfort_saved')
      .then(row => { if (row) setSaved(JSON.parse(row.value)); }).catch(() => undefined);
  }, [db]);
  const keep = (next: typeof saved) => {
    setSaved(next);
    withSerializedTransaction(db, () => db.runAsync(
      'INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
      'comfort_saved', JSON.stringify(next), new Date().toISOString())).catch(() => undefined);
  };
  const ordered = [...ROUTINES].sort((a, b) => Number(saved.favorites.includes(b.id)) - Number(saved.favorites.includes(a.id)));

  // A deadline keeps the timer right even if Android pauses intervals in the background.
  useEffect(() => {
    if (!step) return;
    const deadline = Date.now() + step.seconds * 1000;
    setLeft(step.seconds);
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining === 0) { clearInterval(timer); Vibration.vibrate(300); }
    }, 500);
    return () => clearInterval(timer);
  }, [step]);

  const start = (next: Routine) => { setIndex(0); setRoutine(next); };
  const last = routine ? index === routine.steps.length - 1 : false;

  return (
    <Card style={{ gap: 12 }}>
      <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Comfort corner</Text>
      {routine && step ? (
        <View style={{ gap: 10, alignItems: 'center' }}>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{routine.label} · step {index + 1} of {routine.steps.length}</Text>
          <Text style={{ color: colors.ink, fontSize: 20, fontWeight: '800' }}>{step.title}</Text>
          <Text style={{ color: colors.inkSoft, textAlign: 'center', lineHeight: 21 }}>{step.detail}</Text>
          <Text style={{ color: colors.teal, fontSize: 40, fontWeight: '800' }}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</Text>
          <Bouncy label={last ? 'Finish routine' : 'Next step'} onPress={() => { if (last) setRoutine(null); else setIndex(index + 1); }} style={{ backgroundColor: colors.plumDark, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 40 }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{last ? 'Finish' : 'Next'}</Text>
          </Bouncy>
          <Pressable hitSlop={6} accessibilityRole="button" onPress={() => keep({ ...saved, favorites: saved.favorites.includes(routine.id) ? saved.favorites.filter(id => id !== routine.id) : [...saved.favorites, routine.id] })} style={{ minHeight: 48, justifyContent: 'center' }}>
            <Text style={{ color: colors.blush }}>{saved.favorites.includes(routine.id) ? '★ Favorite' : '☆ Add to favorites'}</Text>
          </Pressable>
          <TextInput value={saved.notes[routine.id] ?? ''} onChangeText={text => keep({ ...saved, notes: { ...saved.notes, [routine.id]: text } })} maxLength={300} multiline accessibilityLabel="Your note for this routine" placeholder="What helps you? (optional)" placeholderTextColor={colors.muted} style={{ alignSelf: 'stretch', color: colors.ink, borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 12 }} />
          <Bouncy label="Stop routine" onPress={() => setRoutine(null)}><Text style={{ color: colors.muted }}>Stop</Text></Bouncy>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {ordered.map(item => (
            <Bouncy key={item.id} label={`Start ${item.label} routine`} onPress={() => start(item)} style={{ flexGrow: 1, flexBasis: '45%', backgroundColor: colors.lilac, borderRadius: 16, padding: 14 }}>
              <Text style={{ fontSize: 26 }}>{item.emoji}</Text>
              <Text style={{ color: colors.ink, fontWeight: '700' }}>{item.label}{saved.favorites.includes(item.id) ? ' ★' : ''}</Text>
            </Bouncy>
          ))}
        </View>
      )}
      <Text style={{ color: colors.muted, fontSize: 11 }}>{PAIN_WARNING}</Text>
    </Card>
  );
}
