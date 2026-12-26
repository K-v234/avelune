import { useCallback, useState } from 'react';
import { Alert, ScrollView, Switch, Text, View, Pressable, TextInput } from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { colors, spacing } from '@/constants/theme';
import { DEFAULT_REMINDERS, formatReminderTime, type ReminderConfig } from '@/features/reminders/reminderConfig';
import { getReminderConfig, saveReminderConfig } from '@/features/reminders/reminderRepository';
import { cancelAveluneReminders, requestReminderPermission, syncReminderNotifications } from '@/features/reminders/notificationService';
import { deleteAllPersonalData } from '@/features/privacy/dataControls';

export default function ProfileScreen() {
  const db = useSQLiteContext();
  const [reminders, setReminders] = useState<ReminderConfig[]>(DEFAULT_REMINDERS);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [permission, setPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [displayName, setDisplayName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const refresh = useCallback(async () => {
    const [config, profile] = await Promise.all([
      getReminderConfig(db),
      db.getFirstAsync<{ display_name: string | null }>('SELECT display_name FROM profile WHERE id = 1'),
    ]);
    setReminders(config);
    setDisplayName(profile?.display_name ?? '');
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
        if (!granted) { Alert.alert('Notifications are off', 'Allow notifications for Avelune in Android settings to receive reminders.'); return; }
      }
      await saveReminderConfig(db, next);
      await syncReminderNotifications(next);
      setReminders(next);
    } catch { Alert.alert('Could not update reminder', 'Your previous reminder settings have been kept. Please try again.'); }
    finally { setBusyId(null); }
  };

  const saveDisplayName = async () => {
    if (savingName) return;
    setSavingName(true);
    try {
      await db.runAsync(
        'INSERT INTO profile (id, display_name, created_at) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET display_name = excluded.display_name',
        displayName.trim() || null,
        new Date().toISOString(),
      );
      Alert.alert('Saved', 'Your profile name has been updated.');
    } catch {
      Alert.alert('Could not save', 'Your profile name was not changed. Please try again.');
    } finally {
      setSavingName(false);
    }
  };

  const confirmDelete = () => Alert.alert('Delete all personal data?', 'This permanently deletes your profile, cycle history, wellness entries, meals and reminder preferences from this device. This cannot be undone.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete everything', style: 'destructive', onPress: () => {
      void (async () => {
        try {
          await cancelAveluneReminders();
          await deleteAllPersonalData(db);
          router.replace('/onboarding');
        } catch { Alert.alert('Deletion incomplete', 'Avelune could not delete all local data. Please try again before sharing or handing over this device.'); }
      })();
    }},
  ]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40, gap: 16 }}>
        <View style={{ gap: 5 }}>
          <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>YOUR SPACE</Text>
          <Text style={{ color: colors.ink, fontSize: 30, fontWeight: '700' }}>Profile & privacy</Text>
          <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 21 }}>Avelune stays on this device. Choose gentle reminders that fit your day.</Text>
        </View>
        <Card style={{ gap: 10 }}>
          <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Your profile</Text>
          <Text style={{ color: colors.muted, fontSize: 13 }}>Change the name shown on your home screen. This stays on this device.</Text>
          <TextInput value={displayName} onChangeText={setDisplayName} maxLength={60} placeholder="Your name (optional)" placeholderTextColor={colors.muted} style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 12, color: colors.ink, backgroundColor: colors.background }} />
          <Pressable disabled={savingName} onPress={saveDisplayName} style={{ backgroundColor: colors.plum, borderRadius: 12, padding: 13, alignItems: 'center', opacity: savingName ? 0.6 : 1 }}><Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{savingName ? 'Saving…' : 'Save profile'}</Text></Pressable>
        </Card>
        <Card style={{ gap: 8 }}>
          <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>Daily reminders</Text>
          <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 19 }}>These are private, local notifications. Times use your device's local time zone.</Text>
          {reminders.map((item, index) => (
            <View key={item.id} style={{ paddingTop: 12, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: colors.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flex: 1, gap: 3 }}><Text style={{ color: colors.ink, fontSize: 14, fontWeight: '600' }}>{item.label}</Text><Text style={{ color: colors.muted, fontSize: 12 }}>{formatReminderTime(item.hour, item.minute)}</Text></View>
              <Switch value={item.enabled} disabled={busyId !== null} onValueChange={value => toggleReminder(item.id, value)} trackColor={{ false: colors.line, true: colors.lilac }} thumbColor={item.enabled ? colors.plum : '#F7F4F8'} />
            </View>
          ))}
          {permission === 'denied' ? <Text style={{ color: colors.muted, fontSize: 12 }}>Notification permission was not granted. You can enable it in Android app settings.</Text> : null}
        </Card>
        <Card style={{ gap: 8 }}>
          <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Privacy by design</Text>
          <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20 }}>Your cycle and wellness entries are stored locally in an encrypted database on supported native builds. Avelune has no account or cloud sync.</Text>
          <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20 }}>Notification permissions are controlled by your device. Reminders can be switched off at any time.</Text>
        </Card>
        <Card style={{ gap: 10 }}>
          <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Delete personal data</Text>
          <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20 }}>Permanently clear your profile, cycle history, wellness check-ins, meals and reminder preferences. Your empty encrypted database remains ready for a fresh start.</Text>
          <Pressable onPress={confirmDelete} style={{ borderWidth: 1, borderColor: '#C96C78', borderRadius: 13, padding: 13, alignItems: 'center' }}><Text style={{ color: '#A44352', fontWeight: '700' }}>Delete all my data</Text></Pressable>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
