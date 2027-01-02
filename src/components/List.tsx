import { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Type';
import { colors } from '@/constants/theme';

export function LargeTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <View style={{ gap: 2 }}>
      {sub ? <Text style={{ color: colors.muted, fontSize: 13 }}>{sub}</Text> : null}
      <Text accessibilityRole="header" style={{ color: colors.ink, fontSize: 32, fontWeight: '800' }}>{title}</Text>
    </View>
  );
}

/** Rounded group of rows, as in system settings. */
export function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      {title ? <Text style={{ color: colors.muted, fontSize: 13, marginLeft: 16 }}>{title}</Text> : null}
      <View style={{ backgroundColor: colors.surface, borderRadius: 16, overflow: 'hidden' }}>{children}</View>
    </View>
  );
}

export function Row({ title, detail, onPress, testID, trailing = '›' }: { title: string; detail?: string; onPress: () => void; testID?: string; trailing?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 0.5, borderBottomColor: colors.line, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.ink, fontSize: 16 }}>{title}</Text>
        {detail ? <Text style={{ color: colors.muted, fontSize: 12 }}>{detail}</Text> : null}
      </View>
      {trailing === '›' ? <Ionicons name="chevron-forward" size={18} color={colors.muted} /> : <Text style={{ color: colors.plum, fontWeight: '700' }}>{trailing}</Text>}
    </Pressable>
  );
}
