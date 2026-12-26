import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { initializeDatabase } from '@/database/initialize';
import { colors } from '@/constants/theme';
import { configureNotificationPresentation } from '@/features/reminders/notificationService';

export default function RootLayout() {
  useEffect(() => { configureNotificationPresentation(); }, []);
  return (
    <SQLiteProvider databaseName="avelune.db" onInit={initializeDatabase} useSuspense>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" />
      </Stack>
    </SQLiteProvider>
  );
}
