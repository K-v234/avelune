import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { colors } from '@/constants/theme';

export default function Index() {
  const db = useSQLiteContext();
  const [destination, setDestination] = useState<'onboarding' | '(tabs)' | null>(null);

  useEffect(() => {
    let active = true;
    db.getFirstAsync<{ id: number }>('SELECT id FROM profile WHERE id = 1')
      .then(profile => { if (active) setDestination(profile ? '(tabs)' : 'onboarding'); })
      .catch(() => { if (active) setDestination('onboarding'); });
    return () => { active = false; };
  }, [db]);

  if (destination) return <Redirect href={destination === 'onboarding' ? '/onboarding' : '/(tabs)'} />;
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}><ActivityIndicator color={colors.plum} /></View>;
}