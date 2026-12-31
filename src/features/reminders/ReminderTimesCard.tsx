import { Text, TextInput } from '@/components/Type';
import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { colors, radius } from '@/constants/theme';
import { parseTime } from '@/features/trackers/trackerRepository';
import type { ReminderConfig } from './reminderConfig';
import { getQuietHours, saveQuietHours } from './reminderRepository';

export function ReminderTimesCard({ reminders, onSaved, onQuietChanged }: {
  reminders: ReminderConfig[]; onSaved: (next: ReminderConfig[]) => Promise<void>; onQuietChanged: () => Promise<void>;
}) {
  const db = useSQLiteContext();
  const [times, setTimes] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  useEffect(() => {
    getQuietHours(db).then(quiet => { setFrom(quiet?.start ?? ''); setTo(quiet?.end ?? ''); }).catch(() => undefined);
  }, [db]);
  const shown = (item: ReminderConfig) => times[item.id] ?? `${String(item.hour).padStart(2, '0')}:${String(item.minute).padStart(2, '0')}`;
  const custom = reminders.find(item => item.id === 'custom');

  async function run(action: () => Promise<void>) {
    try { await action(); Alert.alert('Saved', 'Your reminder settings are updated.'); }
    catch (error) { Alert.alert('Could not save', error instanceof Error ? error.message : 'Please try again.'); }
  }
  const saveTimes = () => run(async () => {
    await onSaved(reminders.map(item => {
      const [hour, minute] = parseTime(shown(item)).split(':').map(Number);
      const body = item.id === 'custom' && message !== null ? message.trim() : item.body;
      if (!body || body.length > 160) throw new Error('Write your reminder in 1 to 160 characters.');
      return { ...item, hour, minute, body };
    }));
    setTimes({});
  });
  const input = { borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, padding: 12, color: colors.ink, backgroundColor: colors.background };
  const button = (label: string, onPress: () => void) => (
    <Pressable hitSlop={6} accessibilityRole="button" onPress={onPress} style={{ minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: radius.control, backgroundColor: colors.plumDark }}><Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{label}</Text></Pressable>
  );

  return (
    <Card style={{ gap: 10 }}>
      <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Times and quiet hours</Text>
      {reminders.map(item => (
        <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text style={{ flex: 1, color: colors.inkSoft, fontSize: 13 }}>{item.label}</Text>
          <TextInput value={shown(item)} onChangeText={value => setTimes(current => ({ ...current, [item.id]: value }))} accessibilityLabel={`${item.label} time`} maxLength={5} style={[input, { width: 90, textAlign: 'center' }]} />
        </View>
      ))}
      <TextInput value={message ?? custom?.body ?? ''} onChangeText={setMessage} maxLength={160} accessibilityLabel="Your reminder message" placeholder="Message for your own reminder" placeholderTextColor={colors.muted} style={input} />
      {button('Save times', () => { saveTimes(); })}
      <Text style={{ color: colors.muted, fontSize: 12 }}>Daily reminders set inside quiet hours are not sent. Leave both empty to turn quiet hours off.</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput value={from} onChangeText={setFrom} accessibilityLabel="Quiet from" placeholder="From 22:00" placeholderTextColor={colors.muted} style={[input, { flex: 1 }]} />
        <TextInput value={to} onChangeText={setTo} accessibilityLabel="Quiet until" placeholder="Until 07:00" placeholderTextColor={colors.muted} style={[input, { flex: 1 }]} />
      </View>
      {button('Save quiet hours', () => { run(async () => { await saveQuietHours(db, from, to); await onQuietChanged(); }); })}
    </Card>
  );
}
