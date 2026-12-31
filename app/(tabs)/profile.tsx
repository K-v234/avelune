import { Text, TextInput } from '@/components/Type';
import { PersonaliseCard } from '@/components/PersonaliseCard';
import { loadPreferences, resetPreferences, savePreferences } from '@/design/preferences';
import { useCallback, useState } from 'react';
import { getDisplayName, saveDisplayName as storeDisplayName } from '@/features/settings/profileRepository';
import { Alert, ScrollView, Switch, View, Pressable } from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { Glow } from '@/components/Glow';
import { ScreenHeader, Segments } from '@/components/Screen';
import { colors, spacing } from '@/constants/theme';
import { DEFAULT_REMINDERS, formatReminderTime, type ReminderConfig } from '@/features/reminders/reminderConfig';
import { ReminderTimesCard } from '@/features/reminders/ReminderTimesCard';
import { AboutCard } from '@/components/AboutCard';
import { getQuietHours, getReminderConfigState, saveReminderConfig } from '@/features/reminders/reminderRepository';
import { getGentleMode, saveGentleMode } from '@/features/reminders/gentleModeRepository';
import { cancelAveluneReminders, requestReminderPermission, syncReminderNotifications } from '@/features/reminders/notificationService';
import { deleteAllPersonalData } from '@/features/privacy/dataControls';
import * as Sharing from 'expo-sharing';
import { createEncryptedBackup, deleteLocalEncryptedBackups, deleteCachedPrivateFiles, pickEncryptedBackup, restoreEncryptedBackup, verifyEncryptedBackupRoundTrip } from '@/features/privacy/encryptedBackup';
import { AppearanceCard } from '@/components/AppearanceCard';
import { loadTheme, resetTheme } from '@/design/themeStore';
import { NotesEditorCard } from '@/features/notes/NotesEditorCard';
import { ProtectionCard } from '@/features/lock/ProtectionCard';
import { DoctorVisitCard } from '@/features/records/DoctorVisitCard';
import { PersonalLibraryCard } from '@/features/records/PersonalLibraryCard';

export default function ProfileScreen() {
  const db = useSQLiteContext();
  const [reminders, setReminders] = useState<ReminderConfig[]>(DEFAULT_REMINDERS);
  const [reminderConfigRecovered, setReminderConfigRecovered] = useState(false);
  const [gentleMode, setGentleMode] = useState(false);
  const [gentleBusy, setGentleBusy] = useState(false);
  // Always read quiet hours from the database so every reschedule respects them.
  const sync = useCallback(async (config: ReminderConfig[], gentle: boolean) => syncReminderNotifications(config, gentle, await getQuietHours(db)), [db]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [permission, setPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [displayName, setDisplayName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [backupPassphrase, setBackupPassphrase] = useState('');
  const [backupPassphraseConfirm, setBackupPassphraseConfirm] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupSelfTestBusy, setBackupSelfTestBusy] = useState(false);
  const refresh = useCallback(async () => {
    const [reminderState, profile, gentle] = await Promise.all([
      getReminderConfigState(db),
      getDisplayName(db),
      getGentleMode(db),
    ]);
    setReminders(reminderState.config);
    setReminderConfigRecovered(reminderState.recoveredFromInvalidData);
    setDisplayName(profile);
    setGentleMode(gentle);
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
      await sync(next, gentleMode);
      try {
        await saveReminderConfig(db, next);
      } catch (error) {
        await sync(reminders, gentleMode).catch(() => undefined);
        throw error;
      }
      setReminders(next);
      setReminderConfigRecovered(false);
    } catch { Alert.alert('Could not update reminder', 'Your previous reminder settings have been kept. Please try again.'); }
    finally { setBusyId(null); }
  };

  const toggleGentleMode = async (enabled: boolean) => {
    if (gentleBusy || backupBusy || busyId !== null) return;
    setGentleBusy(true);
    try {
      await sync(reminders, enabled);
      try {
        await saveGentleMode(db, enabled);
      } catch (error) {
        await sync(reminders, gentleMode).catch(() => undefined);
        throw error;
      }
      setGentleMode(enabled);
      await savePreferences(db, { gentle: enabled });
    } catch (error) {
      Alert.alert('Could not change Gentle Mode', error instanceof Error ? error.message : 'Your existing reminder settings have been kept.');
    } finally {
      setGentleBusy(false);
    }
  };

  const saveDisplayName = async () => {
    if (savingName) return;
    setSavingName(true);
    try {
      await storeDisplayName(db, displayName);
      Alert.alert('Saved', 'Your profile name has been updated.');
    } catch {
      Alert.alert('Could not save', 'Your profile name was not changed. Please try again.');
    } finally {
      setSavingName(false);
    }
  };

  const createBackup = async () => {
    if (backupBusy || backupSelfTestBusy) return;
    if (backupPassphrase !== backupPassphraseConfirm) {
      Alert.alert('Passphrases do not match', 'Enter the same passphrase in both fields.');
      return;
    }
    setBackupBusy(true);
    try {
      const uri = await createEncryptedBackup(db, backupPassphrase);
      if (!(await Sharing.isAvailableAsync())) throw new Error('The device sharing sheet is not available.');
      await Sharing.shareAsync(uri, {
        mimeType: 'application/octet-stream',
        dialogTitle: 'Save your encrypted Avelune backup',
        UTI: 'public.data',
      });
      setBackupPassphrase('');
      setBackupPassphraseConfirm('');
      Alert.alert('Encrypted backup created', 'The backup is encrypted with your passphrase. Avelune does not store that passphrase. Keep both the file and passphrase somewhere safe.');
    } catch (error) {
      Alert.alert('Backup not completed', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBackupBusy(false);
    }
  };

  const runBackupSelfTest = async () => {
    if (backupSelfTestBusy || backupBusy) return;
    setBackupSelfTestBusy(true);
    try {
      const result = await verifyEncryptedBackupRoundTrip();
      Alert.alert('Encrypted backup test passed', `SQLCipher exported and restored all ${result.restoredTables} user-data tables. An incorrect passphrase was rejected without changing the temporary database. Your real Avelune journal was not touched.`);
    } catch (error) {
      Alert.alert('Encrypted backup test failed', error instanceof Error ? error.message : 'The SQLCipher backup/restore self-test did not complete.');
    } finally {
      setBackupSelfTestBusy(false);
    }
  };

  const restoreBackup = async () => {
    if (backupBusy || backupSelfTestBusy) return;
    if (backupPassphrase.length < 12) {
      Alert.alert('Passphrase required', 'Enter the passphrase used when this backup was created. It must be at least 12 characters.');
      return;
    }
    setBackupBusy(true);
    try {
      const selected = await pickEncryptedBackup();
      if (!selected) { setBackupBusy(false); return; }
      setBackupBusy(false);
      Alert.alert(
        'Replace this device’s Avelune data?',
        `Restore "${selected.name}"? Your current profile, cycle and symptom records, wellness entries, meals, doctor visit notes, personal library notes and reminder settings will be replaced. A backup with the wrong passphrase or invalid contents will be rejected without changing your data.`,
        [
          { text: 'Cancel', style: 'cancel', onPress: () => deleteCachedPrivateFiles() },
          { text: 'Restore backup', style: 'destructive', onPress: () => {
            void (async () => {
              if (backupBusy) return;
              setBackupBusy(true);
              try {
                await restoreEncryptedBackup(db, selected.uri, backupPassphrase);
                await loadPreferences(db).catch(() => undefined);
                await loadTheme(db).catch(() => undefined);
                const [restoredReminderState, restoredGentleMode] = await Promise.all([
                  getReminderConfigState(db),
                  getGentleMode(db),
                ]);
                const restored = restoredReminderState.config;
                setReminders(restored);
                setReminderConfigRecovered(restoredReminderState.recoveredFromInvalidData);
                setGentleMode(restoredGentleMode);
                let reminderWarning = false;
                try {
                  await sync(restored, restoredGentleMode);
                } catch {
                  reminderWarning = true;
                }
                setBackupPassphrase('');
                setBackupPassphraseConfirm('');
                Alert.alert(
                  reminderWarning ? 'Data restored; reminders need attention' : 'Restore complete',
                  reminderWarning
                    ? 'Your encrypted journal was restored. Android could not reschedule the local reminders; review notification permission and switch your reminders on again in Profile.'
                    : 'Your encrypted Avelune data has been restored on this device.',
                );
              } catch (error) {
                Alert.alert('Restore failed', error instanceof Error ? error.message : 'Your existing data has been kept. Please check the backup and passphrase.');
              } finally {
                deleteCachedPrivateFiles();
                setBackupBusy(false);
              }
            })();
          }},
        ],
      );
    } catch (error) {
      Alert.alert('Could not select backup', error instanceof Error ? error.message : 'Please try again.');
      setBackupBusy(false);
    }
  };

  const confirmDelete = () => Alert.alert('Delete all personal data?', 'This permanently deletes your profile, cycle and symptom history, wellness entries, meals, doctor visit notes, personal library notes and reminder preferences from this device. This cannot be undone.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete everything', style: 'destructive', onPress: () => {
      void (async () => {
        try {
          await cancelAveluneReminders();
          await deleteLocalEncryptedBackups(db);
          deleteCachedPrivateFiles();
          await deleteAllPersonalData(db);
          resetPreferences();
          resetTheme();
          router.replace('/onboarding');
        } catch { Alert.alert('Deletion incomplete', 'Avelune could not delete all local data. Please try again before sharing or handing over this device.'); }
      })();
    }},
  ]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40, gap: 16 }}>
        <Glow />
        <ScreenHeader icon="heart" eyebrow="YOUR SPACE" title={displayName.trim() ? `${displayName.trim()}'s space` : 'Your space'} subtitle="Notes, reminders, records and privacy, all on this phone." />
        <Segments sections={[
          { id: 'me', label: 'For me', content: (<>
        <AppearanceCard />
        <PersonaliseCard />
        <Card style={{ gap: 10 }}>
          <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Your profile</Text>
          <Text style={{ color: colors.muted, fontSize: 13 }}>Change the name shown on your home screen. This stays on this device.</Text>
          <TextInput value={displayName} onChangeText={setDisplayName} maxLength={60} placeholder="Your name (optional)" placeholderTextColor={colors.muted} style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 12, color: colors.ink, backgroundColor: colors.background }} />
          <Pressable accessibilityRole="button" hitSlop={6} disabled={savingName} onPress={saveDisplayName} style={{ backgroundColor: colors.plumDark, borderRadius: 12, padding: 13, alignItems: 'center', opacity: savingName ? 0.6 : 1 }}><Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{savingName ? 'Saving…' : 'Save profile'}</Text></Pressable>
        </Card>
        <NotesEditorCard />
          </>) },
          { id: 'remind', label: 'Reminders', content: (<>
        <Card style={{ gap: 8 }}>
          <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>Daily reminders</Text>
          <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 19 }}>These are private, local notifications. Times use your device's local time zone.</Text>
          {reminderConfigRecovered ? <Text accessibilityRole="alert" style={{ color: colors.amber, fontSize: 12, lineHeight: 18 }}>A saved reminder preference could not be read. Defaults are shown and have not been saved over your original setting. Change a reminder to save a fresh configuration.</Text> : null}
          {reminders.map((item, index) => (
            <View key={item.id} style={{ paddingTop: 12, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: colors.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flex: 1, gap: 3 }}><Text style={{ color: colors.ink, fontSize: 14, fontWeight: '600' }}>{item.label} · {item.enabled ? 'On' : 'Off'}</Text><Text style={{ color: colors.muted, fontSize: 12 }}>{formatReminderTime(item.hour, item.minute)}</Text></View>
              <Switch testID={`reminder-${item.id}`} accessibilityLabel={item.label + ' reminder'} accessibilityRole="switch" accessibilityState={{ checked: item.enabled, disabled: busyId !== null }} value={item.enabled} disabled={busyId !== null} onValueChange={value => toggleReminder(item.id, value)} trackColor={{ false: colors.line, true: colors.lilac }} thumbColor={item.enabled ? colors.plum : colors.surface} />
            </View>
          ))}
          {permission === 'denied' ? <Text style={{ color: colors.muted, fontSize: 12 }}>Notification permission was not granted. You can enable it in Android app settings.</Text> : null}
        </Card>
        <Card style={{ gap: 9 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Gentle Mode</Text>
              <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>Low-priority local reminders with no vibration on Android. Your check-ins and tracking remain available.</Text>
            </View>
            <Switch
              testID="gentle-mode"
              accessibilityLabel="Gentle Mode"
              accessibilityRole="switch"
              accessibilityState={{ checked: gentleMode, disabled: gentleBusy || backupBusy }}
              value={gentleMode}
              disabled={gentleBusy || backupBusy}
              onValueChange={toggleGentleMode}
              trackColor={{ false: colors.line, true: colors.lilac }}
              thumbColor={gentleMode ? colors.plum : colors.surface}
            />
          </View>
          <Text style={{ color: colors.plum, fontSize: 11, fontWeight: '600' }}>{gentleMode ? 'Gentle delivery is on' : 'Standard delivery is selected'}</Text>
        </Card>
        <ReminderTimesCard reminders={reminders} onSaved={async next => { await sync(next, gentleMode); await saveReminderConfig(db, next); setReminders(next); }} onQuietChanged={() => sync(reminders, gentleMode)} />
          </>) },
          { id: 'records', label: 'Records', content: (<>
        <DoctorVisitCard />
        <PersonalLibraryCard />
          </>) },
          { id: 'privacy', label: 'Privacy', content: (<>
        <ProtectionCard />
        <Card style={{ gap: 10 }}>
          <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Encrypted backup & restore</Text>
          <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20 }}>Create a password-protected SQLCipher backup that you can save outside this phone. Restore it on this or another Avelune install. Use a passphrase of 12–128 characters and keep it separate from the backup file.</Text>
          <TextInput value={backupPassphrase} onChangeText={setBackupPassphrase} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder="Backup / restore passphrase (12+ characters)" placeholderTextColor={colors.muted} style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 12, color: colors.ink, backgroundColor: colors.background }} />
          <TextInput value={backupPassphraseConfirm} onChangeText={setBackupPassphraseConfirm} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder="Confirm backup passphrase" placeholderTextColor={colors.muted} style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 12, color: colors.ink, backgroundColor: colors.background }} />
          <Pressable accessibilityRole="button" hitSlop={6} disabled={backupBusy} onPress={createBackup} style={{ backgroundColor: colors.plumDark, borderRadius: 12, padding: 14, alignItems: 'center', opacity: backupBusy ? 0.5 : 1 }}><Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{backupBusy ? 'Working…' : 'Create encrypted backup'}</Text></Pressable>
          <Pressable accessibilityRole="button" hitSlop={6} disabled={backupBusy} onPress={restoreBackup} style={{ borderWidth: 1, borderColor: colors.plum, borderRadius: 12, padding: 13, alignItems: 'center', opacity: backupBusy ? 0.5 : 1 }}><Text style={{ color: colors.plum, fontWeight: '700' }}>Restore from .avlbackup file</Text></Pressable>
          <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16 }}>The backup file is encrypted by SQLCipher. Your passphrase is never saved by Avelune. Losing it means the backup cannot be opened.</Text>
          <Pressable accessibilityRole="button" hitSlop={6} disabled={backupSelfTestBusy || backupBusy} onPress={runBackupSelfTest} style={{ borderWidth: 1, borderColor: colors.plum, borderRadius: 12, padding: 12, alignItems: 'center', opacity: backupSelfTestBusy || backupBusy ? 0.5 : 1 }}><Text style={{ color: colors.plum, fontWeight: '700' }}>{backupSelfTestBusy ? 'Testing encrypted backup…' : 'Run encrypted backup self-test'}</Text></Pressable>
        </Card>
        <Card style={{ gap: 8 }}>
          <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Privacy by design</Text>
          <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20 }}>Your cycle and wellness entries are stored locally in an encrypted database on supported native builds. Avelune has no account or cloud sync.</Text>
          <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20 }}>Notification permissions are controlled by your device. Reminders can be switched off at any time.</Text>
        </Card>
        <Card style={{ gap: 10 }}>
          <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Delete personal data</Text>
          <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20 }}>Permanently clear your profile, cycles, symptoms, wellness check-ins, meals, doctor visit preparation, personal library notes and reminder preferences. Your encrypted database remains ready for a fresh start. App-private backup copies are also deleted; copies saved elsewhere are not affected.</Text>
          <Pressable accessibilityRole="button" hitSlop={6} onPress={confirmDelete} style={{ borderWidth: 1, borderColor: colors.blush, borderRadius: 13, padding: 13, alignItems: 'center' }}><Text style={{ color: colors.blush, fontWeight: '700' }}>Delete all my data</Text></Pressable>
        </Card>
        <AboutCard />
          </>) },
        ]} />
      </ScrollView>
    </SafeAreaView>
  );
}
