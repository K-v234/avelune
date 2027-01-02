import { Text } from '@/components/Type';
import { hasProfile } from '@/features/settings/profileRepository';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '@/constants/theme';

type Destination = 'loading' | 'onboarding' | 'tabs' | 'error';

export default function Index() {
  const db = useSQLiteContext();
  const [destination, setDestination] = useState<Destination>('loading');
  const [attempt, setAttempt] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;
    setDestination('loading');
    hasProfile(db)
      .then(profile => { if (active) setDestination(profile ? 'tabs' : 'onboarding'); })
      .catch(error => {
        if (!active) return;
        setErrorMessage(error instanceof Error ? error.message : 'The encrypted local database could not be opened.');
        setDestination('error');
      });
    return () => { active = false; };
  }, [db, attempt]);

  if (destination === 'tabs') return <Redirect href="/(tabs)" />;
  if (destination === 'onboarding') return <Redirect href="/onboarding" />;

  if (destination === 'error') {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', padding: spacing.lg, gap: 14 }}>
        <Text style={{ color: colors.plum, fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>AVELUNE · DATABASE</Text>
        <Text style={{ color: colors.ink, fontSize: 25, fontWeight: '700' }}>Your private data could not be opened</Text>
        <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 21 }}>Avelune stopped instead of opening an empty profile, so your existing records are not overwritten. Make sure you are using the supported Avelune Android build, then try again.</Text>
        <Text selectable style={{ color: colors.muted, fontSize: 11, lineHeight: 17 }}>{errorMessage}</Text>
        <Pressable accessibilityRole="button" hitSlop={6} onPress={() => setAttempt(value => value + 1)} style={{ backgroundColor: colors.plumDark, borderRadius: 14, padding: 15, alignItems: 'center' }}>
          <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Try again</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}><ActivityIndicator color={colors.plum} /></View>;
}
