import { Text } from '@/components/Type';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, radius } from '@/constants/theme';
import { REGIONS, type Side } from './bodyRegions';

const FIGURE = 'M100 12a24 24 0 1 1 0 48a24 24 0 1 1 0-48zM82 68h36q22 4 26 30l14 84q2 12-8 13t-13-10l-13-64l-2 40q14 26 8 64l-8 120q-1 9-10 9t-10-9l-2-103l-2 103q-1 9-10 9t-10-9l-8-120q-6-38 8-64l-2-40l-13 64q-3 11-13 10t-8-13l14-84q4-26 26-30z';

export function BodyMap({ value, onChange }: { value: string | null; onChange: (region: string | null) => void }) {
  const [side, setSide] = useState<Side>('front');
  const regions = REGIONS.filter(region => region.side === side);
  const pick = (id: string) => onChange(value === id ? null : id);
  const chip = (label: string, selected: boolean, onPress: () => void) => (
    <Pressable hitSlop={6} key={label} accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 12, borderRadius: radius.control, backgroundColor: selected ? colors.plumDark : colors.lilac }}>
      <Text style={{ color: selected ? '#FFFFFF' : colors.ink, fontSize: 12, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ gap: 10, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {chip('Front', side === 'front', () => setSide('front'))}
        {chip('Back', side === 'back', () => setSide('back'))}
      </View>
      <View style={{ width: 200, height: 360 }}>
        <Svg width={200} height={360} viewBox="0 0 200 360" importantForAccessibility="no-hide-descendants">
          <Path d={FIGURE} fill={colors.lilac} stroke={colors.plum} strokeWidth={1.5} />
          {regions.map(region => <Circle key={region.id} cx={region.x} cy={region.y} r={value === region.id ? 15 : 9} fill={value === region.id ? colors.blush : colors.plum} opacity={value === region.id ? 0.95 : 0.55} />)}
        </Svg>
        {regions.map(region => <Pressable accessibilityRole="button" hitSlop={6} key={region.id} accessible={false} onPress={() => pick(region.id)} style={{ position: 'absolute', left: region.x - 18, top: region.y - 18, width: 36, height: 36 }} />)}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
        {regions.map(region => chip(region.label, value === region.id, () => pick(region.id)))}
      </View>
    </View>
  );
}
