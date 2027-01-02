import { Text } from '@/components/Type';
import { Alert, Pressable, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from './Card';
import { colors, radius, type ThemeMode } from '@/constants/theme';
import { saveTheme, useThemeMode } from '@/design/themeStore';

const CHOICES: { value: ThemeMode; label: string }[] = [
  { value: 'dark', label: 'Midnight' }, { value: 'light', label: 'Pearl' }, { value: 'system', label: 'Match phone' },
];

export function AppearanceCard() {
  const db = useSQLiteContext();
  const mode = useThemeMode();
  return (
    <Card style={{ gap: 12 }}>
      <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Appearance</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {CHOICES.map(item => (
          <Pressable hitSlop={6} key={item.value} testID={`theme-${item.value}`} accessibilityRole="button" accessibilityState={{ selected: mode === item.value }} onPress={() => { saveTheme(db, item.value).catch(() => Alert.alert('Could not change theme', 'Please try again.')); }} style={{ flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.control, backgroundColor: mode === item.value ? colors.plumDark : colors.lilac }}>
            <Text style={{ color: mode === item.value ? '#FFFFFF' : colors.ink, fontWeight: '700', fontSize: 12 }}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}
