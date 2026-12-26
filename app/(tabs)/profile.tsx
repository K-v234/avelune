import { useCallback, useState } from 'react';
import { Alert, ScrollView, Switch, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { colors, spacing } from '@/constants/theme';
import { DEFAULT_REMINDERS, formatReminderTime, type ReminderConfig } from '@/features/reminders/reminderConfig';
import { getReminderConfig, saveReminderConfig } from '@/features/reminders/reminderRepository';
import { requestReminderPermission, syncReminderNotifications } from '@/features/reminders/notificationService';

export default function ProfileScreen() {
  const db = useSQLiteContext();
  const [reminders, setReminders] = useState<ReminderConfig[]>(DEFAULT_REMINDERS);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [permission, setPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');

  const refresh = useCallback(async () => {
    const config = await getReminderConfig(db);
    setReminders(config);
  }, [db]);
  useFocusEffect(useCallback(() => { refresh().catch(() => Alert.alert('Could not load settings', 'Please reopen this screen and try again.')); }, [refresh]));

  const toggleReminder = async (id: ReminderConfig['id'], enabled: boolean) => {
    if (busyId) return;
    setBusyId(id);
    try {
      const next = reminders.map(item => item.id === id ? { ...item, enabled } : item);
      if (enabled) {
        const granted = await requestReminderPermission();
        setPermission(granted ? 'granted' : 'denied');
        if (!granted) {
          Alert.alert('Notifications are off', 'Allow notifications for Avelune in Android settings to receive reminders.');
          return;
        }
      }
      await saveReminderConfig(db, next);
      await syncReminderNotifications(next);
      setReminders(next);
    } catch {
      Alert.alert('Could not update reminder', 'Your previous reminder settings have been kept. Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40, gap: 16 }}>
        <View style={{ gap: 5 }}>
          <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>YOUR SPACE</Text>
          <Text style={{ color: colors.ink, fontSize: 30, fontWeight: '700' }}>Profile & privacy</Text>
          <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 21 }}>Avelune stays on this device. Choose gentle reminders that fit your day.</Text>
        </View>
        <Card style={{ gap: 8 }}>
          <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>Daily reminders</Text>
          <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 19 }}>These are private, local notifications. They do not send your wellness information anywhere. Times use your device's local time zone.</Text>
          {reminders.map((item, index) => (
            <View key={item.id} style={{ paddingTop: 12, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: colors.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '600' }}>{item.label}</Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>{formatReminderTime(item.hour, item.minute)}</Text>
              </View>
              <Switch value={item.enabled} disabled={busyId !== null} onValueChange={value => toggleReminder(item.id, value)} trackColor={{ false: colors.line, true: colors.lilac }} thumbColor={item.enabled ? colors.plum : '#F7F4F8'} />
            </View>
          ))}
          {permission === 'denied' ? <Text style={{ color: colors.muted, fontSize: 12 }}>Notification permission was not granted. You can enable it in Android app settings.</Text> : null}
        </Card>
        <Card style={{ gap: 8 }}>
          <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Privacy by design</Text>
          <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20 }}>Your cycle and wellness entries are stored locally in an encrypted database on supported native builds. Avelune has no account or cloud sync.</Text>
          <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20 }}>You are in control of notification permissions through your device settings. Reminders can be switched off at any time.</Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
