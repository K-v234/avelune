import { useEffect, useRef } from 'react';
import { Animated, AppState, Easing, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { colors } from '@/constants/theme';
import { usePreferences } from '@/design/preferences';
import { useReducedMotion } from '@/design/useReducedMotion';

/** Slow aurora behind the top of a screen. Still when motion is reduced or the app is hidden. */
export function Glow() {
  const drift = useRef(new Animated.Value(0)).current;
  const { motion, gentle } = usePreferences();
  const reduced = useReducedMotion() || motion === 'subtle';
  useEffect(() => {
    if (reduced) { drift.setValue(0); return; }
    const step = (toValue: number) => Animated.timing(drift, { toValue, duration: 11000, easing: Easing.inOut(Easing.sin), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([step(1), step(0)]));
    loop.start();
    const app = AppState.addEventListener('change', state => { if (state === 'active') loop.start(); else loop.stop(); });
    return () => { loop.stop(); app.remove(); };
  }, [drift, reduced]);
  if (gentle) return null;
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 420 }}>
      <Animated.View style={{ flex: 1, transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [-18, 22] }) }, { scale: drift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] }}>
        <Svg width="100%" height="100%" viewBox="0 0 400 420" preserveAspectRatio="xMidYMid slice">
          <Defs>
            <RadialGradient id="violet" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={colors.plum} stopOpacity="0.34" /><Stop offset="1" stopColor={colors.plum} stopOpacity="0" /></RadialGradient>
            <RadialGradient id="rose" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={colors.blush} stopOpacity="0.24" /><Stop offset="1" stopColor={colors.blush} stopOpacity="0" /></RadialGradient>
          </Defs>
          <Circle cx="70" cy="90" r="210" fill="url(#violet)" />
          <Circle cx="360" cy="200" r="190" fill="url(#rose)" />
        </Svg>
      </Animated.View>
    </View>
  );
}
