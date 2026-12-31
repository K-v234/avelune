import { ReactNode, useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, ViewStyle } from 'react-native';
import { useReducedMotion } from '@/design/useReducedMotion';

/** Fades and lifts content into place. */
export function FadeIn({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: ViewStyle }) {
  const value = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) { value.setValue(1); return; }
    Animated.timing(value, { toValue: 1, duration: 320, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [value, delay, reduced]);
  return (
    <Animated.View style={[style, { opacity: value, transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** A button that springs when pressed. */
export function Bouncy({ children, onPress, label, disabled, style }: { children: ReactNode; onPress: () => void; label: string; disabled?: boolean; style?: ViewStyle }) {
  const scale = useRef(new Animated.Value(1)).current;
  const reduced = useReducedMotion();
  const spring = (toValue: number) => { if (!reduced) Animated.spring(scale, { toValue, useNativeDriver: true, speed: 30, bounciness: 9 }).start(); };
  return (
    <Animated.View style={[style, { transform: [{ scale }] }]}>
      <Pressable hitSlop={6} accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} onPressIn={() => spring(0.9)} onPressOut={() => spring(1)} style={{ alignItems: 'center' }}>
        {children}
      </Pressable>
    </Animated.View>
  );
}
