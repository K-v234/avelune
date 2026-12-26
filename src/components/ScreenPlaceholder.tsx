import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, View } from 'react-native';
import { colors, spacing } from '@/constants/theme';
import { Card } from './Card';

export function ScreenPlaceholder({ eyebrow, title, description, icon }: { eyebrow: string; title: string; description: string; icon: keyof typeof Ionicons.glyphMap }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={{ padding: spacing.lg, gap: 18 }}>
        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>{eyebrow}</Text>
        <Text style={{ color: colors.ink, fontSize: 30, fontWeight: '700' }}>{title}</Text>
        <Card style={{ padding: 24, gap: 14 }}>
          <View style={{ width: 54, height: 54, borderRadius: 18, backgroundColor: colors.lilac, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={icon} size={27} color={colors.plum} />
          </View>
          <Text style={{ color: colors.ink, fontSize: 16, fontWeight: '700' }}>Coming in the next build</Text>
          <Text style={{ color: colors.muted, lineHeight: 22 }}>{description}</Text>
        </Card>
        <Text style={{ color: colors.muted, fontSize: 12 }}>Phase 1 foundation · Avelune</Text>
      </View>
    </SafeAreaView>
  );
}