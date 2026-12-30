import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { Bouncy } from '@/components/Motion';
import { colors } from '@/constants/theme';
import { toLocalDate } from '@/lib/date';
import { listMoodCheckinsForDate, saveMoodCheckin, type CheckinSlot } from './moodCheckinRepository';
import { addWater, type Mood } from './wellnessRepository';

const MOODS: { mood: Mood; emoji: string; label: string }[] = [
  { mood: 'great', emoji: '🤩', label: 'Great' }, { mood: 'good', emoji: '🙂', label: 'Good' },
  { mood: 'okay', emoji: '😌', label: 'Okay' }, { mood: 'low', emoji: '🥺', label: 'Low' },
  { mood: 'difficult', emoji: '😣', label: 'Hard' },
];

export function currentSlot(hour: number): CheckinSlot {
  return hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : hour < 21 ? 'evening' : 'night';
}

/** One tap saves how she feels right now, keeping anything already written for this time of day. */
export function QuickLogCard({ onSaved }: { onSaved: () => Promise<void> }) {
  const db = useSQLiteContext();
  const [message, setMessage] = useState('One tap is enough.');
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<string>) {
    if (busy) return;
    setBusy(true);
    try {
      setMessage(await action());
      await onSaved();
    } catch (error) {
      Alert.alert('Could not save', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const logMood = (mood: Mood, label: string) => run(async () => {
    const date = toLocalDate(new Date());
    const slot = currentSlot(new Date().getHours());
    const existing = (await listMoodCheckinsForDate(db, date)).find(item => item.slot === slot);
    await saveMoodCheckin(db, { date, slot, mood, energy: existing?.energy, stress: existing?.stress, note: existing?.note });
    return `Saved: feeling ${label.toLowerCase()} this ${slot}.`;
  });

  return (
    <Card style={{ gap: 12 }}>
      <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>How are you right now?</Text>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {MOODS.map(item => (
          <Bouncy key={item.mood} label={`Quick mood ${item.label}`} disabled={busy} onPress={() => { logMood(item.mood, item.label); }}>
            <Text style={{ fontSize: 30 }}>{item.emoji}</Text>
            <Text style={{ color: colors.muted, fontSize: 11 }}>{item.label}</Text>
          </Bouncy>
        ))}
      </View>
      <Bouncy label="Add a glass of water" disabled={busy} onPress={() => { run(async () => `Water today: ${await addWater(db, 250)} ml.`); }}>
        <Text style={{ color: colors.teal, fontWeight: '700' }}>💧 + 1 glass (250 ml)</Text>
      </Bouncy>
      <Text accessibilityLiveRegion="polite" style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>{message}</Text>
    </Card>
  );
}
