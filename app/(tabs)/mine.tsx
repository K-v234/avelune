import { useEffect, useState } from 'react';
import { BackHandler, Pressable, ScrollView, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Group, LargeTitle, Row } from '@/components/List';
import { Text } from '@/components/Type';
import { colors, spacing } from '@/constants/theme';
import { toLocalDate } from '@/lib/date';
import { BreathingCard } from '@/components/BreathingCard';
import { CareCard } from '@/features/care/CareCard';
import { JournalCard } from '@/features/journal/JournalCard';
import { KeepsakeList } from '@/features/keepsakes/KeepsakeList';
import { ReliefCard } from '@/features/keepsakes/ReliefCard';
import { NotesEditorCard } from '@/features/notes/NotesEditorCard';
import { DoctorVisitCard } from '@/features/records/DoctorVisitCard';
import { PersonalLibraryCard } from '@/features/records/PersonalLibraryCard';

const PAGES = {
  letters: { title: 'Open when…', detail: 'Letters for hard days', group: 'For the heart' },
  notes: { title: 'Love notes', detail: 'Surprises shown on Today', group: 'For the heart' },
  journal: { title: 'Journal', detail: 'Write it down', group: 'For the heart' },
  wish: { title: 'Wishlist and cravings', detail: undefined, group: 'For the heart' },
  special: { title: 'Special days', detail: 'Countdowns', group: 'For the heart' },
  relief: { title: 'Relief and comfort', detail: 'Timers, breathing, routines', group: 'For hard days' },
  health: { title: 'Health folder', detail: 'Doctor visits and notes', group: 'To keep ready' },
  bag: { title: 'Period bag', detail: 'Checklist', group: 'To keep ready' },
} as const;
type Page = keyof typeof PAGES;

function content(page: Page) {
  switch (page) {
    case 'letters': return <KeepsakeList kind="letter" />;
    case 'notes': return <NotesEditorCard />;
    case 'journal': return <JournalCard date={toLocalDate(new Date())} />;
    case 'wish': return <KeepsakeList kind="wish" />;
    case 'special': return <KeepsakeList kind="special" />;
    case 'bag': return <KeepsakeList kind="bag" />;
    case 'relief': return <><ReliefCard /><CareCard /><BreathingCard /></>;
    case 'health': return <><DoctorVisitCard /><PersonalLibraryCard /></>;
  }
}

export default function MineScreen() {
  const [page, setPage] = useState<Page | null>(null);
  // Leaving the tab returns to the list, so private pages are not left open.
  useFocusEffect(useCallback(() => () => setPage(null), []));
  useEffect(() => {
    if (!page) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => { setPage(null); return true; });
    return () => back.remove();
  }, [page]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView key={page ?? 'list'} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40, gap: 16 }}>
        {page ? <>
          <Pressable testID="mine-back" accessibilityRole="button" accessibilityLabel="Back to Mine" onPress={() => setPage(null)} style={{ minHeight: 48, justifyContent: 'center' }}><Text style={{ color: colors.plum, fontSize: 16 }}>‹ Mine</Text></Pressable>
          <LargeTitle title={PAGES[page].title} />
          {content(page)}
        </> : <>
          <LargeTitle title="Mine" sub="Only yours, only on this phone" />
          {['For the heart', 'For hard days', 'To keep ready'].map(group => (
            <View key={group}><Group title={group}>
              {(Object.keys(PAGES) as Page[]).filter(id => PAGES[id].group === group).map(id => <Row key={id} testID={`mine-${id}`} title={PAGES[id].title} detail={PAGES[id].detail} onPress={() => setPage(id)} />)}
            </Group></View>
          ))}
        </>}
      </ScrollView>
    </SafeAreaView>
  );
}
