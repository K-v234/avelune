import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card } from '@/components/Card';
import { colors, spacing } from '@/constants/theme';

export default function HomeScreen() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 36, gap: 18 }}>
        <View style={{ gap: 5 }}>
          <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '600', letterSpacing: 1 }}>AVELUNE · YOUR WELLNESS SPACE</Text>
          <Text style={{ color: colors.ink, fontSize: 30, fontWeight: '700' }}>Good evening</Text>
          <Text style={{ color: colors.muted, fontSize: 15 }}>A little space to check in with yourself.</Text>
        </View>
        <Card style={{ backgroundColor: colors.lilac, padding: 22 }}>
          <Text style={{ color: colors.plum, fontSize: 13, fontWeight: '700' }}>YOUR CYCLE</Text>
          <Text style={{ color: colors.ink, fontSize: 26, fontWeight: '700', marginTop: 8 }}>Your story starts here</Text>
          <Text style={{ color: colors.inkSoft, fontSize: 14, lineHeight: 21, marginTop: 8 }}>Add your last period date to begin building a personal cycle history.</Text>
          <View style={{ marginTop: 18, height: 8, borderRadius: 8, backgroundColor: '#FFFFFF99' }}>
            <View style={{ width: '18%', height: 8, borderRadius: 8, backgroundColor: colors.plum }} />
          </View>
          <Text style={{ color: colors.plum, fontSize: 11, marginTop: 8 }}>Cycle insights become more useful as you log over time.</Text>
        </Card>
        <Text style={{ color: colors.ink, fontSize: 19, fontWeight: '700' }}>A gentle check-in</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Card style={{ flex: 1 }}><Text style={{ fontSize: 22 }}>🌿</Text><Text style={{ color: colors.ink, fontWeight: '700', marginTop: 8 }}>How are you?</Text><Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>Mood and energy</Text></Card>
          <Card style={{ flex: 1 }}><Text style={{ fontSize: 22 }}>💧</Text><Text style={{ color: colors.ink, fontWeight: '700', marginTop: 8 }}>Stay hydrated</Text><Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>Your daily water</Text></Card>
        </View>
        <Card><Text style={{ color: colors.ink, fontSize: 16, fontWeight: '700' }}>Your privacy comes first</Text><Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 6 }}>Avelune is designed to keep your wellness information on this device. No account or cloud sync is required.</Text></Card>
      </ScrollView>
    </SafeAreaView>
  );
}