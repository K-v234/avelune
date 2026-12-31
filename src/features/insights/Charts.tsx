import { Text } from '@/components/Type';
import { View } from 'react-native';
import { Card } from '@/components/Card';
import { colors } from '@/constants/theme';

export function Panel({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <Card style={{ gap: 9 }}>
      <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>{title}</Text>
      {hint ? <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>{hint}</Text> : null}
      {children}
    </Card>
  );
}

export const Empty = ({ text }: { text: string }) => <Text style={{ color: colors.muted, fontSize: 13 }}>{text}</Text>;

/** Horizontal bars: readable on a narrow screen and by screen readers. */
export function Bars({ rows, max, unit = '' }: { rows: { label: string; value: number }[]; max?: number; unit?: string }) {
  const top = max ?? Math.max(...rows.map(row => row.value), 1);
  return (
    <View style={{ gap: 7 }}>
      {rows.map(row => (
        <View key={row.label} accessible accessibilityLabel={`${row.label}: ${row.value}${unit}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ width: 82, color: colors.muted, fontSize: 11 }}>{row.label}</Text>
          <View style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.lilac }}>
            <View style={{ width: `${Math.min(100, row.value / top * 100)}%`, height: 10, borderRadius: 5, backgroundColor: colors.plum }} />
          </View>
          <Text style={{ minWidth: 56, textAlign: 'right', color: colors.ink, fontSize: 12, fontWeight: '700' }}>{row.value}{unit}</Text>
        </View>
      ))}
    </View>
  );
}
