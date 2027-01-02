import { useSwipe } from './useSwipe';
import { Text } from '@/components/Type';
import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { colors } from '@/constants/theme';
import { preferences } from '@/design/preferences';
import { addDays, parseLocalDate, toLocalDate } from '@/lib/date';

export function formatDate(value: string): string {
  const style = preferences().dateFormat;
  if (style === 'iso') return value;
  if (style === 'numeric') return value.split('-').reverse().join('/');
  return parseLocalDate(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function shiftMonth(month: string, amount: number): string {
  const date = parseLocalDate(month);
  return toLocalDate(new Date(date.getUTCFullYear(), date.getUTCMonth() + amount, 1));
}

export function monthCells(month: string): string[] {
  const start = addDays(month, -parseLocalDate(month).getUTCDay());
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

/** Tap to pick a past or present date; no typing. */
export function DateField({ label, value, onChange, allowFuture = false }: { label: string; value: string; onChange: (date: string) => void; allowFuture?: boolean }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(value.slice(0, 7) + '-01');
  const today = toLocalDate(new Date());
  const cells = monthCells(month);
  const swipe = useSwipe(direction => { if (direction !== 'down') setMonth(current => shiftMonth(current, direction === 'left' ? 1 : -1)); });
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: colors.muted, fontSize: 12 }}>{label}</Text>
      <Pressable hitSlop={6} accessibilityRole="button" accessibilityLabel={`${label}: ${formatDate(value)}`} onPress={() => { setMonth(value.slice(0, 7) + '-01'); setOpen(true); }} style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 14, backgroundColor: colors.background }}>
        <Text style={{ color: colors.ink, fontWeight: '700' }}>{formatDate(value)}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: '#000000CC', justifyContent: 'center', padding: 20 }}>
          <View {...swipe} style={{ backgroundColor: colors.surface, borderRadius: 22, padding: 14, gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Pressable accessibilityRole="button" hitSlop={6} accessibilityLabel="Previous month" onPress={() => setMonth(shiftMonth(month, -1))} style={{ padding: 12 }}><Text style={{ color: colors.plum, fontSize: 22 }}>‹</Text></Pressable>
              <Text style={{ color: colors.ink, fontWeight: '700' }}>{parseLocalDate(month).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</Text>
              <Pressable accessibilityRole="button" hitSlop={6} accessibilityLabel="Next month" onPress={() => setMonth(shiftMonth(month, 1))} style={{ padding: 12 }}><Text style={{ color: colors.plum, fontSize: 22 }}>›</Text></Pressable>
            </View>
            {Array.from({ length: 6 }, (_, week) => (
              <View key={week} style={{ flexDirection: 'row' }}>
                {cells.slice(week * 7, week * 7 + 7).map(date => (
                  <Pressable accessibilityRole="button" hitSlop={6} key={date} accessibilityLabel={date} disabled={!allowFuture && date > today} onPress={() => { onChange(date); setOpen(false); }} style={{ flex: 1, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: date === value ? colors.plumDark : 'transparent', opacity: !allowFuture && date > today ? 0.2 : date.slice(0, 7) === month.slice(0, 7) ? 1 : 0.4 }}>
                    <Text style={{ color: colors.ink }}>{Number(date.slice(-2))}</Text>
                  </Pressable>
                ))}
              </View>
            ))}
            <Pressable accessibilityRole="button" hitSlop={6} onPress={() => setOpen(false)} style={{ padding: 12, alignItems: 'center' }}><Text style={{ color: colors.muted }}>Close</Text></Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}
