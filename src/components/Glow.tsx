import { View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { colors } from '@/constants/theme';

/** Soft aurora light behind the top of a screen. */
export function Glow() {
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 420 }}>
      <Svg width="100%" height="100%" viewBox="0 0 400 420" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <RadialGradient id="violet" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={colors.plum} stopOpacity="0.38" /><Stop offset="1" stopColor={colors.plum} stopOpacity="0" /></RadialGradient>
          <RadialGradient id="rose" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={colors.blush} stopOpacity="0.26" /><Stop offset="1" stopColor={colors.blush} stopOpacity="0" /></RadialGradient>
        </Defs>
        <Circle cx="70" cy="90" r="210" fill="url(#violet)" />
        <Circle cx="360" cy="200" r="190" fill="url(#rose)" />
      </Svg>
    </View>
  );
}
