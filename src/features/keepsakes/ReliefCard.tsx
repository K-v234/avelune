import { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { GlassButton } from '@/components/Glass';
import { Text } from '@/components/Type';
import { colors } from '@/constants/theme';
import { reliefSummary } from './dates';
import { addKeepsake, listKeepsakes } from './keepsakeRepository';
import { startTimer, stopTimer } from './notifications';

const METHODS = ['Heat pad', 'Rest', 'Stretching', 'Warm drink', 'Medicine', 'Walk'];

export function ReliefCard() {
  const db = useSQLiteContext();
  const [method, setMethod] = useState<string | null>(null);
  const [summary, setSummary] = useState<ReturnType<typeof reliefSummary>>([]);
  const refresh = useCallback(async () => setSummary(reliefSummary(await listKeepsakes(db, 'relief'))), [db]);
  useFocusEffect(useCallback(() => { refresh().catch(() => undefined); }, [refresh]));
  const timer = (id: 'heat' | 'change', minutes: number, text: string) => {
    startTimer(id, minutes).then(ok => Alert.alert(ok ? 'Timer set' : 'Notifications are off', ok ? text : 'Allow notifications to use timers.'))
      .catch(() => Alert.alert('Could not set the timer', 'Please try again.'));
  };
  const record = (helped: boolean) => {
    if (!method) return;
    addKeepsake(db, 'relief', method, { done: helped }).then(() => { setMethod(null); return refresh(); }).catch(() => Alert.alert('Could not save', 'Please try again.'));
  };

  return (
    <Card style={{ gap: 12 }}>
      <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>Relief and timers</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <GlassButton label="Heat · 20 min" onPress={() => timer('heat', 20, 'You will be reminded in 20 minutes.')} style={{ flex: 1 }} />
        <GlassButton label="Change · 4 hr" onPress={() => timer('change', 240, 'You will be reminded in 4 hours.')} style={{ flex: 1 }} />
      </View>
      <GlassButton label="Stop timers" selected={false} onPress={() => { Promise.all([stopTimer('heat'), stopTimer('change')]).catch(() => undefined); }} />
      <Text style={{ color: colors.muted }}>What did you try?</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {METHODS.map(name => <GlassButton key={name} label={name} selected={method === name} onPress={() => setMethod(name)} />)}
      </View>
      {method ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <GlassButton label="It helped" onPress={() => record(true)} style={{ flex: 1 }} />
          <GlassButton label="Not this time" selected={false} onPress={() => record(false)} style={{ flex: 1 }} />
        </View>
      ) : null}
      {summary.map(item => <Text key={item.title} style={{ color: colors.inkSoft }}>{item.title}: helped {item.helped} of {item.tried}</Text>)}
    </Card>
  );
}
