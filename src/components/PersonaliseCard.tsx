import { Text } from '@/components/Type';
import { Alert, Pressable, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from './Card';
import { colors, radius } from '@/constants/theme';
import { savePreferences, usePreferences, type Preferences } from '@/design/preferences';

const GROUPS: { key: keyof Preferences; title: string; choices: [Preferences[keyof Preferences], string][] }[] = [
  { key: 'accent', title: 'Accent colour', choices: [['lavender', 'Lavender'], ['rose', 'Rose'], ['teal', 'Teal']] },
  { key: 'motion', title: 'Motion', choices: [['full', 'Full'], ['subtle', 'Subtle'], ['off', 'Off']] },
  { key: 'dateFormat', title: 'Date format', choices: [['medium', '5 Jan 2027'], ['numeric', '05/01/2027'], ['iso', '2027-01-05']] },
  { key: 'waterUnit', title: 'Water unit', choices: [['ml', 'ml'], ['floz', 'fl oz']] },
  { key: 'tone', title: 'Assistant tone', choices: [['brief', 'Straight'], ['warm', 'Warm']] },
  { key: 'lockMinutes', title: 'App lock asks again after', choices: [[0, 'At once'], [1, '1 minute'], [5, '5 minutes']] },
];

export function PersonaliseCard() {
  const db = useSQLiteContext();
  const current = usePreferences();
  return (
    <Card style={{ gap: 10 }}>
      <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Make it yours</Text>
      {GROUPS.map(group => (
        <View key={group.key} style={{ gap: 6 }}>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{group.title}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {group.choices.map(([value, label]) => {
              const on = current[group.key] === value;
              return (
                <Pressable key={label} testID={`pref-${group.key}-${value}`} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { savePreferences(db, { [group.key]: value }).catch(() => Alert.alert('Could not save', 'Please try again.')); }} style={{ flex: 1, minHeight: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4, borderRadius: radius.control, backgroundColor: on ? colors.plumDark : colors.lilac }}>
                  <Text style={{ color: on ? '#FFFFFF' : colors.ink, fontSize: 12, textAlign: 'center' }}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </Card>
  );
}
