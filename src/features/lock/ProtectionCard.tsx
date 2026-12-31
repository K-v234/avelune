import { Text } from '@/components/Type';
import { useCallback, useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { Card } from '@/components/Card';
import { colors } from '@/constants/theme';
import { toLocalDate } from '@/lib/date';
import { listCycles } from '@/features/cycle/cycleRepository';
import { buildForecast } from '@/features/cycle/prediction';
import { requestReminderPermission, syncPeriodAlert } from '@/features/reminders/notificationService';
import { buildReport } from '@/features/report/report';
import { getFlag, setFlag } from './settings';

export function ProtectionCard() {
  const db = useSQLiteContext();
  const [lock, setLock] = useState(false);
  const [alert, setAlert] = useState(false);
  const [busy, setBusy] = useState(false);

  useFocusEffect(useCallback(() => {
    Promise.all([getFlag(db, 'app_lock'), getFlag(db, 'period_alert')])
      .then(([a, b]) => { setLock(a); setAlert(b); })
      .catch(() => Alert.alert('Could not load', 'Your settings could not be read.'));
  }, [db]));

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try { await action(); }
    catch (error) { Alert.alert('Could not complete', error instanceof Error ? error.message : 'Please try again.'); }
    finally { setBusy(false); }
  }

  const toggleLock = (next: boolean) => run(async () => {
    if (await LocalAuthentication.getEnrolledLevelAsync() === LocalAuthentication.SecurityLevel.NONE) {
      throw new Error('Set up a screen lock or fingerprint on this phone first.');
    }
    const result = await LocalAuthentication.authenticateAsync({ promptMessage: next ? 'Turn on app lock' : 'Turn off app lock' });
    if (!result.success) return;
    await setFlag(db, 'app_lock', next);
    setLock(next);
  });

  const toggleAlert = (next: boolean) => run(async () => {
    if (next && !await requestReminderPermission()) throw new Error('Allow notifications for Avelune in Android settings.');
    const today = toLocalDate(new Date());
    await syncPeriodAlert(next ? buildForecast(await listCycles(db), today)?.nextStart ?? null : null);
    await setFlag(db, 'period_alert', next);
    setAlert(next);
  });

  const shareReport = () => run(async () => {
    if (!await Sharing.isAvailableAsync()) throw new Error('Sharing is not available on this device.');
    const today = toLocalDate(new Date());
    const file = new File(Paths.cache, `avelune-report-${today}.txt`);
    if (file.exists) file.delete();
    file.create();
    file.write(await buildReport(db, today));
    try { await Sharing.shareAsync(file.uri, { mimeType: 'text/plain', dialogTitle: 'Share cycle summary' }); }
    finally { if (file.exists) file.delete(); }
  });

  const row = (title: string, detail: string, value: boolean, onChange: (next: boolean) => void, testID: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ color: colors.ink, fontWeight: '700' }}>{title}</Text>
        <Text style={{ color: colors.muted, fontSize: 12 }}>{detail}</Text>
      </View>
      <Switch testID={testID} accessibilityLabel={title} value={value} disabled={busy} onValueChange={onChange} trackColor={{ false: colors.line, true: colors.plumDark }} thumbColor="#F5F2FF" />
    </View>
  );

  return (
    <Card style={{ gap: 16 }}>
      {row('App lock', 'Ask for fingerprint or screen lock to open Avelune.', lock, toggleLock, 'app-lock')}
      {row('Period heads-up', 'A discreet notification two days before the estimate.', alert, toggleAlert, 'period-alert')}
      <Pressable hitSlop={6} accessibilityRole="button" disabled={busy} onPress={shareReport} style={{ borderWidth: 1, borderColor: colors.plum, borderRadius: 14, padding: 13, alignItems: 'center' }}>
        <Text style={{ color: colors.plum, fontWeight: '700' }}>Share summary with a doctor</Text>
      </Pressable>
      <Text style={{ color: colors.muted, fontSize: 11 }}>The shared summary is plain, unencrypted text. Send it only to people you trust.</Text>
    </Card>
  );
}
