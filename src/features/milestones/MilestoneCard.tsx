import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/Card';
import { GlassButton } from '@/components/Glass';
import { Text } from '@/components/Type';
import { colors } from '@/constants/theme';
import { useReducedMotion } from '@/design/useReducedMotion';
import { listCycles } from '@/features/cycle/cycleRepository';
import { getSetting, setSetting } from '@/features/settings/settingsRepository';
import { listWellness } from '@/features/wellness/wellnessRepository';
import { reachedMilestones, unseen, type Milestone } from './milestones';

export function MilestoneCard() {
  const db = useSQLiteContext();
  const reduced = useReducedMotion();
  const [fresh, setFresh] = useState<Milestone[]>([]);
  const burst = useRef(new Animated.Value(0)).current;

  useFocusEffect(useCallback(() => {
    (async () => {
      const [days, cycles, stored] = await Promise.all([listWellness(db, 365), listCycles(db), getSetting(db, 'celebrated')]);
      setFresh(unseen(reachedMilestones(days.length, cycles.length), stored));
    })().catch(() => undefined);
  }, [db]));

  const newest = fresh[fresh.length - 1];
  useEffect(() => {
    if (!newest) return;
    if (reduced) { burst.setValue(1); return; }
    burst.setValue(0);
    Animated.spring(burst, { toValue: 1, useNativeDriver: true, speed: 4, bounciness: 14 }).start();
  }, [newest, reduced, burst]);

  if (!newest) return null;
  async function dismiss() {
    const stored = await getSetting(db, 'celebrated');
    await setSetting(db, 'celebrated', [...(stored ? stored.split(',') : []), ...fresh.map(item => item.id)].join(','));
    setFresh([]);
  }
  return (
    <Card variant="hero" style={{ alignItems: 'center', gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 14 }} importantForAccessibility="no-hide-descendants">
        {['✨', '🌷', '💜', '🌷', '✨'].map((mark, i) => (
          <Animated.View key={i} style={{ opacity: burst, transform: [{ translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [24, i % 2 ? -4 : 4] }) }, { scale: burst }] }}>
            <Text style={{ fontSize: 24 }}>{mark}</Text>
          </Animated.View>
        ))}
      </View>
      <Text accessibilityRole="header" style={{ color: colors.ink, fontSize: 18, fontWeight: '800', textAlign: 'center' }}>{newest.title}</Text>
      <GlassButton label="Lovely" onPress={() => { dismiss().catch(() => setFresh([])); }} />
    </Card>
  );
}
