import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { colors, spacing } from '@/constants/theme';
import { estimateNextPeriod, listCycles, type CycleRecord } from '@/features/cycle/cycleRepository';

export default function HomeScreen() {
  const db = useSQLiteContext();
  const [cycles, setCycles] = useState<CycleRecord[]>([]);
  const [displayName, setDisplayName] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const profile = await db.getFirstAsync<{ display_name: string | null }>('SELECT display_name FROM profile WHERE id = 1');
    setDisplayName(profile?.display_name ?? null);
    setCycles(await listCycles(db));
  }, [db]);

  useFocusEffect(useCallback(() => { refresh().catch(() => undefined); }, [refresh]));
  const active = cycles.find(cycle => !cycle.end_date);
  const estimate = estimateNextPeriod(cycles);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 36, gap: 18 }}>
        <View style={{ gap: 5 }}>
          <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '600', letterSpacing: 1 }}>AVELUNE · YOUR WELLNESS SPACE</Text>
          <Text style={{ color: colors.ink, fontSize: 30, fontWeight: '700' }}>{displayName ? `Hello, ${displayName}` : 'Hello there'}</Text>
          <Text style={{ color: colors.muted, fontSize: 15 }}>A little space to check in with yourself.</Text>
        </View>
        <Card style={{ backgroundColor: colors.lilac, padding: 22 }}>
          <Text style={{ color: colors.plum, fontSize: 13, fontWeight: '700' }}>YOUR CYCLE</Text>
          <Text style={{ color: colors.ink, fontSize: 25, fontWeight: '700', marginTop: 8 }}>{active ? 'Period in progress' : estimate ? 'Your next period estimate' : 'Your story starts here'}</Text>
          <Text style={{ color: colors.inkSoft, fontSize: 14, lineHeight: 21, marginTop: 8 }}>
            {active ? `Your latest period started on ${active.start_date}.` : estimate ? `Around ${estimate.date}, based on ${estimate.basedOn} recent cycle interval(s). This date may vary.` : 'Log your period dates to begin building a personal cycle history.'}
          </Text>
          <View style={{ marginTop: 18, height: 8, borderRadius: 8, backgroundColor: '#FFFFFF99' }}>
            <View style={{ width: active ? '75%' : estimate ? '50%' : '18%', height: 8, borderRadius: 8, backgroundColor: colors.plum }} />
          </View>
          <Text style={{ color: colors.plum, fontSize: 11, marginTop: 8 }}>Estimates are not guarantees or contraception guidance.</Text>
        </Card>
        <Text style={{ color: colors.ink, fontSize: 19, fontWeight: '700' }}>A gentle check-in</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Card style={{ flex: 1 }}><Text style={{ fontSize: 22 }}>🌿</Text><Text style={{ color: colors.ink, fontWeight: '700', marginTop: 8 }}>How are you?</Text><Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>Mood and energy tracking is coming next.</Text></Card>
          <Card style={{ flex: 1 }}><Text style={{ fontSize: 22 }}>💧</Text><Text style={{ color: colors.ink, fontWeight: '700', marginTop: 8 }}>Stay hydrated</Text><Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>Hydration tracking is coming next.</Text></Card>
        </View>
        <Card><Text style={{ color: colors.ink, fontSize: 16, fontWeight: '700' }}>Your privacy comes first</Text><Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 6 }}>Avelune is designed to keep your wellness information on this device. No account or cloud sync is required.</Text></Card>
      </ScrollView>
    </SafeAreaView>
  );
}
