import { useRef } from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/theme';
import { useThemeName } from '@/design/themeStore';
import { LockGate } from '@/features/lock/LockGate';

const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
  index: 'home-outline', calendar: 'calendar-outline', track: 'add-circle-outline',
  insights: 'analytics-outline', profile: 'person-circle-outline',
};

export default function TabLayout() {
  const theme = useThemeName();
  const first = useRef(theme);
  return (
    <LockGate>
    <Tabs key={theme} initialRouteName={theme === first.current ? 'index' : 'profile'} screenOptions={({ route }) => ({
      headerShown: false, tabBarActiveTintColor: colors.blush, tabBarInactiveTintColor: colors.muted,
      tabBarStyle: { height: 70, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 8, paddingBottom: 8, borderTopColor: colors.line, backgroundColor: colors.surface },
      tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? (icons[route.name]?.replace('-outline', '') as keyof typeof Ionicons.glyphMap) : icons[route.name] ?? 'ellipse-outline'} color={color} size={size} />,
    })}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="calendar" options={{ title: 'Calendar' }} />
      <Tabs.Screen name="track" options={{ title: 'Track' }} />
      <Tabs.Screen name="insights" options={{ title: 'Insights' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
    </LockGate>
  );
}