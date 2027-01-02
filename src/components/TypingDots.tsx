import { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import { colors } from '@/constants/theme';

export function TypingDots() {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(value, { toValue: 3, duration: 900, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [value]);
  return (
    <View accessibilityLabel="Avelune is replying" style={{ alignSelf: 'flex-start', flexDirection: 'row', gap: 5, padding: 14, borderRadius: 18, backgroundColor: colors.surface }}>
      {[0, 1, 2].map(i => <Animated.View key={i} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.plum, opacity: value.interpolate({ inputRange: [0, i + 0.5, 3], outputRange: [0.3, 1, 0.3] }) }} />)}
    </View>
  );
}
