import { Text } from '@/components/Type';

import Constants from 'expo-constants';
import { Card } from './Card';
import { colors } from '@/constants/theme';

export function AboutCard() {
  return (
    <Card style={{ gap: 8 }}>
      <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>About Avelune</Text>
      <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20 }}>Version {Constants.expoConfig?.version ?? 'unknown'}. A private cycle and wellness journal that works offline. It is not a medical device and does not diagnose, prevent or plan pregnancy.</Text>
    </Card>
  );
}
