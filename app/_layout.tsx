import { Text } from '@/components/Type';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Stack } from 'expo-router';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { initializeDatabase } from '@/database/initialize';
import { colors, spacing } from '@/constants/theme';
import { loadPreferences } from '@/design/preferences';
import { loadTheme, useThemeName } from '@/design/themeStore';
import { DMSerifDisplay_400Regular, useFonts } from '@expo-google-fonts/dm-serif-display';
import { Manrope_400Regular, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold } from '@expo-google-fonts/manrope';
import { configureNotificationPresentation } from '@/features/reminders/notificationService';

export default function RootLayout() {
  const [databaseReady, setDatabaseReady] = useState(false);
  const [databaseError, setDatabaseError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const theme = useThemeName();
  useFonts({ DMSerifDisplay_400Regular, Manrope_400Regular, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold });

  const onDatabaseInit = useCallback(async (db: SQLiteDatabase) => {
    await initializeDatabase(db);
    await loadPreferences(db);
    await loadTheme(db);
    setDatabaseReady(true);
    setDatabaseError(null);
  }, []);

  const onDatabaseError = useCallback((error: Error) => {
    setDatabaseReady(false);
    setDatabaseError(error.message || 'The encrypted database could not be opened.');
  }, []);

  useEffect(() => {
    configureNotificationPresentation();
  }, []);

  const retryDatabase = () => {
    setDatabaseReady(false);
    setDatabaseError(null);
    setAttempt(value => value + 1);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <SQLiteProvider
        key={attempt}
        databaseName="avelune.db"
        onInit={onDatabaseInit}
        onError={onDatabaseError}
      >
        <StatusBar style={theme === 'light' ? 'dark' : 'light'} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="onboarding" />
        </Stack>
      </SQLiteProvider>

      {!databaseReady && !databaseError ? (
        <SafeAreaView style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background, gap: 12 }}>
          <ActivityIndicator color={colors.plum} size="large" />
          <Text style={{ color: colors.muted, fontSize: 13 }}>Opening your encrypted Avelune space…</Text>
        </SafeAreaView>
      ) : null}

      {databaseError ? (
        <SafeAreaView style={{ position: 'absolute', inset: 0, justifyContent: 'center', padding: spacing.lg, backgroundColor: colors.background, gap: 14 }}>
          <Text style={{ color: colors.plum, fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>AVELUNE · PRIVATE DATABASE</Text>
          <Text style={{ color: colors.ink, fontSize: 25, fontWeight: '700' }}>Your encrypted data could not be opened</Text>
          <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 21 }}>Avelune stopped instead of creating a fresh profile or overwriting existing records. Use the supported native Avelune build and try again. Your existing database was not intentionally reset.</Text>
          <Text selectable style={{ color: colors.muted, fontSize: 11, lineHeight: 17 }}>{databaseError}</Text>
          <Pressable accessibilityRole="button" hitSlop={6} onPress={retryDatabase} style={{ backgroundColor: colors.plumDark, borderRadius: 14, padding: 15, alignItems: 'center' }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Try again</Text>
          </Pressable>
        </SafeAreaView>
      ) : null}
    </View>
  );
}
