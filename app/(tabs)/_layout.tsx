import { View } from 'react-native';
import { useRef } from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/theme';
import { useReducedMotion } from '@/design/useReducedMotion';
import { usePreferences } from '@/design/preferences';
import { useThemeName } from '@/design/themeStore';
import { LockGate } from '@/features/lock/LockGate';

const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
  index: 'sunny-outline', cycle: 'calendar-outline', track: 'add-circle-outline',
  insights: 'stats-chart-outline', mine: 'heart-outline',
};

export default function TabLayout() {
  const theme = useThemeName();
  const reduced = useReducedMotion();
  const { accent, dateFormat, waterUnit } = usePreferences();
  // Screens read colours and formats while rendering, so a change remounts them.
  const look = `${theme}-${accent}-${dateFormat}-${waterUnit}`;
  const first = useRef(look);
  return (
    <LockGate>
    <Tabs key={look} initialRouteName={look === first.current ? 'index' : 'profile'} screenOptions={({ route }) => ({
      headerShown: false, animation: reduced ? 'none' : 'shift', tabBarActiveTintColor: colors.plum, tabBarInactiveTintColor: colors.muted,
      tabBarStyle: { height: 72, paddingTop: 8, paddingBottom: 8, borderTopColor: colors.line, backgroundColor: colors.surface },
      tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? (icons[route.name]?.replace('-outline', '') as keyof typeof Ionicons.glyphMap) : icons[route.name] ?? 'ellipse-outline'} color={color} size={size} />,
    })}>
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="cycle" options={{ title: 'Calendar' }} />
      <Tabs.Screen name="track" options={{ title: 'Log', tabBarIcon: () => <View style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.plumDark }}><Ionicons name="add" size={28} color="#FFFFFF" /></View>, tabBarLabelStyle: { display: 'none' }, tabBarAccessibilityLabel: 'Log' }} />
      <Tabs.Screen name="insights" options={{ title: 'Insights' }} />
      <Tabs.Screen name="mine" options={{ title: 'Mine' }} />
      <Tabs.Screen name="profile" options={{ href: null, title: 'Settings' }} />
    </Tabs>
    </LockGate>
  );
}