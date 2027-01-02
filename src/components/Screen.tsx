import { Text } from '@/components/Type';
import { ReactNode, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, headingFont } from '@/constants/theme';
import { FadeIn } from './Motion';

type Icon = keyof typeof Ionicons.glyphMap;

export function ScreenHeader({ icon, eyebrow, title, subtitle }: { icon: Icon; eyebrow: string; title: string; subtitle: string }) {
  return (
    <FadeIn style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.lilac }}>
          <Ionicons name={icon} size={21} color={colors.blush} />
        </View>
        <Text style={{ color: colors.blush, fontSize: 12, fontWeight: '800', letterSpacing: 2 }}>{eyebrow}</Text>
      </View>
      <Text style={{ color: colors.ink, fontSize: 34, fontFamily: headingFont }}>{title}</Text>
      <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 21 }}>{subtitle}</Text>
    </FadeIn>
  );
}

/** Pill switcher. Hidden panes stay mounted so half-typed entries are not lost. */
export function Segments({ sections, request, requestKey }: { sections: { id: string; label: string; content: ReactNode }[]; request?: string; requestKey?: string }) {
  const [active, setActive] = useState(sections[0].id);
  // A quick action elsewhere can ask for a particular pane.
  useEffect(() => { if (request && sections.some(section => section.id === request)) setActive(request); }, [request, requestKey]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', padding: 5, gap: 4, borderRadius: 30, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }}>
        {sections.map(section => {
          const selected = section.id === active;
          return (
            <Pressable hitSlop={6} key={section.id} testID={`seg-${section.id}`} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => setActive(section.id)} style={{ flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 24, backgroundColor: selected ? colors.plumDark : 'transparent' }}>
              <Text numberOfLines={1} style={{ color: selected ? '#FFFFFF' : colors.muted, fontSize: 12, fontWeight: '700' }}>{section.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {sections.map(section => (
        <View key={section.id} style={{ display: section.id === active ? 'flex' : 'none', gap: 16 }}>{section.content}</View>
      ))}
    </View>
  );
}
