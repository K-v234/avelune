import { Text } from '@/components/Type';
import { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors } from '@/constants/theme';
import { daysBetween, addDays } from '@/lib/date';
import { useReducedMotion } from '@/design/useReducedMotion';
import type { Forecast } from './prediction';

const SIZE = 250;
const RADIUS = 108;
const LENGTH = 2 * Math.PI * RADIUS;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** One lap is one cycle: period, estimated fertile window, and today's position. */
export function CycleRing({ forecast }: { forecast: Forecast }) {
  const { cycleLength, periodLength, cycleDay, fertileStart, nextStart } = forecast;
  const cycleStart = addDays(nextStart, -cycleLength);
  const fertileOffset = daysBetween(cycleStart, fertileStart);
  const arc = (from: number, days: number, color: string) => (
    <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={color} strokeWidth={16} fill="none" strokeLinecap="round"
      strokeDasharray={`${LENGTH * days / cycleLength} ${LENGTH}`}
      strokeDashoffset={-LENGTH * from / cycleLength}
      rotation={-90} origin={`${SIZE / 2}, ${SIZE / 2}`} />
  );
  const angle = (Math.min(cycleDay, cycleLength) - 0.5) / cycleLength * 2 * Math.PI - Math.PI / 2;
  const pulse = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) { pulse.setValue(1); return; }
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 2200, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [pulse, reduced]);
  // Sweeps from the first day of the cycle up to today.
  const sweep = useRef(new Animated.Value(0)).current;
  const progress = Math.min(cycleDay, cycleLength) / cycleLength;
  useEffect(() => {
    if (reduced) { sweep.setValue(progress); return; }
    Animated.timing(sweep, { toValue: progress, duration: 850, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [sweep, progress, reduced]);
  const dotX = SIZE / 2 + RADIUS * Math.cos(angle);
  const dotY = SIZE / 2 + RADIUS * Math.sin(angle);
  return (
    <View style={{ width: SIZE, height: SIZE, alignSelf: 'center' }} accessible accessibilityLabel={`Cycle day ${cycleDay} of about ${cycleLength}`}>
      <Svg width={SIZE} height={SIZE}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={colors.lilac} strokeWidth={16} fill="none" />
        {arc(0, periodLength, colors.blush)}
        {arc(Math.max(0, fertileOffset), 7, colors.teal)}
        <AnimatedCircle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS - 14} stroke={colors.plum} strokeWidth={4} fill="none" strokeLinecap="round"
          strokeDasharray={`${2 * Math.PI * (RADIUS - 14)}`} strokeDashoffset={sweep.interpolate({ inputRange: [0, 1], outputRange: [2 * Math.PI * (RADIUS - 14), 0] })}
          rotation={-90} origin={`${SIZE / 2}, ${SIZE / 2}`} />
        <Circle cx={dotX} cy={dotY} r={11} fill={colors.ink} stroke={colors.plum} strokeWidth={5} />
      </Svg>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: dotX - 14, top: dotY - 14, width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.ink, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.8, 2.1] }) }] }} />
      <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: colors.muted, fontSize: 12, letterSpacing: 2 }}>CYCLE DAY</Text>
        <Text style={{ color: colors.ink, fontSize: 58, fontWeight: '800' }}>{cycleDay}</Text>
        <Text style={{ color: colors.inkSoft, fontSize: 13 }}>of about {cycleLength}</Text>
      </View>
    </View>
  );
}
