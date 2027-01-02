import { Text } from '@/components/Type';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { Card } from '@/components/Card';
import { colors } from '@/constants/theme';

/** A paced 4s in, 6s out breathing guide for cramp or stress moments. */
export function BreathingCard() {
  const [running, setRunning] = useState(false);
  const [inhale, setInhale] = useState(true);
  const scale = useRef(new Animated.Value(0.55)).current;

  useEffect(() => {
    if (!running) return;
    let active = true;
    const step = (breathingIn: boolean) => {
      if (!active) return;
      setInhale(breathingIn);
      Animated.timing(scale, { toValue: breathingIn ? 1 : 0.55, duration: breathingIn ? 4000 : 6000, useNativeDriver: true })
        .start(({ finished }) => { if (finished) step(!breathingIn); });
    };
    step(true);
    return () => { active = false; scale.stopAnimation(); scale.setValue(0.55); };
  }, [running, scale]);

  return (
    <Card style={{ alignItems: 'center', gap: 12 }}>
      <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Calm breathing</Text>
      <View style={{ width: 130, height: 130, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={{ position: 'absolute', width: 130, height: 130, borderRadius: 65, backgroundColor: colors.plumDark, opacity: 0.55, transform: [{ scale }] }} />
        <Text style={{ color: colors.ink, fontWeight: '700' }}>{running ? (inhale ? 'Breathe in' : 'Breathe out') : 'Ready'}</Text>
      </View>
      <Pressable hitSlop={6} accessibilityRole="button" onPress={() => setRunning(value => !value)} style={{ borderWidth: 1, borderColor: colors.plum, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 28 }}>
        <Text style={{ color: colors.plum, fontWeight: '700' }}>{running ? 'Stop' : 'Start'}</Text>
      </Pressable>
    </Card>
  );
}
