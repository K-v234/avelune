import { Text } from '@/components/Type';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Card } from '@/components/Card';
import { colors, radius } from '@/constants/theme';
import { ACTIONS, DEFAULT_LAYOUT, METRICS, moveSection, SECTIONS, toggle, type ActionId, type MetricId, type TodayLayout } from './layout';

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable hitSlop={6} accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, borderRadius: radius.control, backgroundColor: selected ? colors.plumDark : colors.lilac }}>
      <Text style={{ color: selected ? '#FFFFFF' : colors.ink, fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

export function CustomiseCard({ layout, onChange }: { layout: TodayLayout; onChange: (next: TodayLayout) => void }) {
  const [open, setOpen] = useState(false);
  const move = (label: string, text: string, onPress: () => void) => (
    <Pressable hitSlop={6} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: colors.plum, fontSize: 20 }}>{text}</Text>
    </Pressable>
  );
  return (
    <Card style={{ gap: 12 }}>
      <Pressable hitSlop={6} testID="customise-today" accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: colors.plum, fontWeight: '700' }}>{open ? 'Done customising' : 'Customise Today'}</Text>
      </Pressable>
      {open ? (
        <>
          {layout.order.map(id => (
            <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Chip label={layout.hidden.includes(id) ? 'Hidden' : 'Shown'} selected={!layout.hidden.includes(id)} onPress={() => onChange({ ...layout, hidden: toggle(layout.hidden, id) })} />
              <Text style={{ flex: 1, color: colors.ink, marginLeft: 8 }}>{SECTIONS[id]}</Text>
              {move(`Move ${SECTIONS[id]} up`, '↑', () => onChange(moveSection(layout, id, -1)))}
              {move(`Move ${SECTIONS[id]} down`, '↓', () => onChange(moveSection(layout, id, 1)))}
            </View>
          ))}
          <Text style={{ color: colors.ink, fontWeight: '700' }}>Snapshot metrics</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(Object.keys(METRICS) as MetricId[]).map(id => <Chip key={id} label={METRICS[id]} selected={layout.metrics.includes(id)} onPress={() => onChange({ ...layout, metrics: toggle(layout.metrics, id) })} />)}
          </View>
          <Text style={{ color: colors.ink, fontWeight: '700' }}>Quick actions</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(Object.keys(ACTIONS) as ActionId[]).map(id => <Chip key={id} label={ACTIONS[id]} selected={layout.actions.includes(id)} onPress={() => onChange({ ...layout, actions: toggle(layout.actions, id) })} />)}
          </View>
          <Pressable hitSlop={6} accessibilityRole="button" onPress={() => onChange(DEFAULT_LAYOUT)} style={{ minHeight: 48, justifyContent: 'center', alignItems: 'center' }}>
            <Text style={{ color: colors.blush, fontWeight: '700' }}>Restore default layout</Text>
          </Pressable>
        </>
      ) : null}
    </Card>
  );
}
