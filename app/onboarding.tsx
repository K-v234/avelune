import { useState } from 'react';
import { withDatabaseLock } from '@/database/transactions';
import { View, Text, TextInput, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { colors, spacing } from '@/constants/theme';

export default function OnboardingScreen() {
  const db = useSQLiteContext();
  const [displayName, setDisplayName] = useState('');
  const [accepted, setAccepted] = useState(false);

  async function save() {
    if (!accepted) {
      Alert.alert('One more step', 'Please confirm that you understand this is a personal wellness tracker, not a medical device.');
      return;
    }
    try {
      await withDatabaseLock(db, () => db.runAsync(
        'INSERT INTO profile (id, display_name, created_at) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET display_name = excluded.display_name',
        displayName.trim() || null,
        new Date().toISOString()
      ));
      router.replace('/(tabs)');
    } catch {
      Alert.alert('Could not save', 'Your profile could not be saved. Please try again.');
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, padding: spacing.lg, justifyContent: 'center' }}>
      <Text style={{ color: colors.plum, fontWeight: '700', letterSpacing: 1 }}>WELCOME TO AVELUNE</Text>
      <Text style={{ color: colors.ink, fontSize: 32, fontWeight: '700', marginTop: 12 }}>Your body, your pace.</Text>
      <Text style={{ color: colors.muted, fontSize: 15, lineHeight: 23, marginTop: 12 }}>A private space to understand your cycle and notice your own patterns over time.</Text>
      <Text style={{ color: colors.ink, fontWeight: '700', marginTop: 34, marginBottom: 8 }}>What should we call you? (Optional)</Text>
      <TextInput value={displayName} onChangeText={setDisplayName} placeholder="Your name" placeholderTextColor={colors.muted} style={{ backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: 14, padding: 15, color: colors.ink }} />
      <Pressable accessibilityRole="button" hitSlop={6} onPress={() => setAccepted(v => !v)} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginTop: 22 }}>
        <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: colors.plum, backgroundColor: accepted ? colors.plumDark : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {accepted ? <Text style={{ color: 'white', fontWeight: '700' }}>✓</Text> : null}
        </View>
        <Text style={{ flex: 1, color: colors.muted, lineHeight: 20 }}>I understand Avelune is a wellness journal, not a medical diagnosis or contraception tool.</Text>
      </Pressable>
      <Pressable accessibilityRole="button" hitSlop={6} onPress={save} style={{ backgroundColor: colors.plumDark, padding: 17, borderRadius: 16, alignItems: 'center', marginTop: 30 }}>
        <Text style={{ color: 'white', fontWeight: '700', fontSize: 15 }}>Continue</Text>
      </Pressable>
      <Text style={{ color: colors.muted, fontSize: 11, textAlign: 'center', marginTop: 14 }}>Your profile is stored locally on this device.</Text>
    </SafeAreaView>
  );
}