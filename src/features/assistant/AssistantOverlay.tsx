import { GlassInput } from '@/components/Glass';
import { TypingDots } from '@/components/TypingDots';
import { useSwipe } from '@/components/useSwipe';
import { useReducedMotion } from '@/design/useReducedMotion';
import { Text } from '@/components/Type';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePathname } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from '@/constants/theme';
import { getSetting, setSetting } from '@/features/settings/settingsRepository';
import { listCycles } from '@/features/cycle/cycleRepository';
import { listRecentSymptoms } from '@/features/symptoms/symptomRepository';
import { listWellness } from '@/features/wellness/wellnessRepository';
import { toLocalDate } from '@/lib/date';
import { preferences } from '@/design/preferences';
import { FadeIn } from '@/components/Motion';
import { answer, keepable, withTone, PROMPTS, SCOPES, type Scope } from './engine';

interface Turn { from: 'me' | 'app'; text: string; evidence?: string[]; private?: boolean }

/** Drawn inside LockGate (not a Modal) so the app lock also covers it. */
export function AssistantOverlay({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [allowed, setAllowed] = useState<Scope[]>([]);
  const [text, setText] = useState('');
  const scroller = useRef<ScrollView>(null);
  const [typing, setTyping] = useState(false);
  const busy = useRef(false);
  const generation = useRef(0);
  const reduced = useReducedMotion();
  const swipeDown = useSwipe(direction => { if (direction === 'down') setOpen(false); });

  const write = useCallback((key: string, value: string) => setSetting(db, key, value), [db]);

  async function show() {
    setOpen(true);
    try {
      const [history, access] = await Promise.all([getSetting(db, 'assistant_history'), getSetting(db, 'assistant_access')]);
      setTurns(JSON.parse(history || '[]'));
      setAllowed((access || '').split(',').filter(Boolean) as Scope[]);
    } catch { setTurns([]); }
  }

  useEffect(() => {
    if (!open) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => { setOpen(false); return true; });
    return () => back.remove();
  }, [open]);

  async function ask(question: string) {
    const clean = question.trim();
    if (!clean || busy.current) return;
    busy.current = true;
    const started = generation.current;
    setText('');
    try {
      // Only read what she has allowed.
      const [cycles, symptoms, wellness] = await Promise.all([
        allowed.includes('cycle') ? listCycles(db) : [],
        allowed.includes('symptoms') ? listRecentSymptoms(db, 365) : [],
        allowed.includes('wellness') ? listWellness(db, 30) : [],
      ]);
      const reply = answer(clean, { cycles, symptoms, wellness }, allowed, toLocalDate(new Date()));
      const next: Turn[] = [...turns, { from: 'me' as const, text: clean, private: reply.private }, { from: 'app' as const, text: withTone(reply, preferences().tone), evidence: reply.evidence, private: reply.private }].slice(-40);
      // A short pause reads as a reply. Safety messages are never delayed.
      if (!reply.private && !reduced) {
        setTurns(next.slice(0, -1));
        setTyping(true);
        await new Promise(resolve => setTimeout(resolve, 450));
      }
      // Cleared or access changed while waiting: drop this reply.
      if (generation.current !== started) return;
      setTurns(next);
      // Crisis messages are shown but never kept, including by later saves.
      await write('assistant_history', JSON.stringify(keepable(next)));
    } catch { Alert.alert('Could not answer', 'Please try again.'); }
    finally { busy.current = false; setTyping(false); }
  }

  async function toggle(id: Scope) {
    const next = allowed.includes(id) ? allowed.filter(item => item !== id) : [...allowed, id];
    generation.current += 1;
    try {
      await write('assistant_access', next.join(','));
      // Removing access also removes answers that quoted those records.
      if (next.length < allowed.length) { await write('assistant_history', '[]'); setTurns([]); }
      setAllowed(next);
    } catch { Alert.alert('Could not save', 'Please try again.'); }
  }

  const chip = (label: string, onPress: () => void, on = false, testID?: string) => (
    <Pressable hitSlop={6} key={label} testID={testID} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 24, backgroundColor: on ? colors.plumDark : colors.lilac }}>
      <Text style={{ color: on ? '#FFFFFF' : colors.ink, fontSize: 12 }}>{label}</Text>
    </Pressable>
  );

  // The page behind stays mounted but is hidden from screen readers while the assistant is open.
  const page = <View style={{ flex: 1 }} importantForAccessibility={open ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={open}>{children}</View>;
  if (!open) {
    return (
      <>{page}
      <Pressable hitSlop={6} testID="assistant-open" accessibilityRole="button" accessibilityLabel="Ask Avelune" onPress={() => { show(); }} style={{ position: 'absolute', right: 14, bottom: 82 + insets.bottom, width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.plumDark, opacity: 0.92 }}>
        <Ionicons name="sparkles" size={22} color="#FFFFFF" />
      </Pressable></>
    );
  }
  return (
    <>{page}
    <KeyboardAvoidingView behavior="padding" style={{ position: 'absolute', inset: 0, backgroundColor: '#000000AA', paddingTop: insets.top + 36, justifyContent: 'flex-end' }}>
    <FadeIn style={{ flex: 1 }}>
    <View style={{ flex: 1, backgroundColor: colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderColor: colors.glassBorder, paddingTop: 14, paddingBottom: insets.bottom + 8, paddingHorizontal: 16, gap: 10 }}>
      <View {...swipeDown} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ flex: 1, color: colors.ink, fontSize: 22, fontWeight: '800' }}>Ask Avelune</Text>
        {turns.length ? chip('Clear', () => { generation.current += 1; write('assistant_history', '[]').then(() => setTurns([])).catch(() => Alert.alert('Could not clear', 'Please try again.')); }) : null}
        {chip('Close', () => setOpen(false))}
      </View>
      <Text style={{ color: colors.muted, fontSize: 12 }}>Simple on-device answers, not medical advice. Choose what it may read:</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{SCOPES.map(item => chip(`${allowed.includes(item.id) ? '✓ ' : ''}${item.label}`, () => { toggle(item.id); }, allowed.includes(item.id), `scope-${item.id}`))}</View>
      <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ gap: 10, paddingVertical: 6 }} onContentSizeChange={() => scroller.current?.scrollToEnd()}>
        {turns.map((turn, index) => (
          <FadeIn key={index}><View style={{ alignSelf: turn.from === 'me' ? 'flex-end' : 'flex-start', maxWidth: '88%', borderRadius: radius.control, padding: 12, gap: 5, backgroundColor: turn.from === 'me' ? colors.plumDark : colors.surface }}>
            <Text style={{ color: turn.from === 'me' ? '#FFFFFF' : colors.ink }}>{turn.text}</Text>
            {turn.evidence?.length ? <Text style={{ color: colors.muted, fontSize: 11 }}>From your records:{'\n'}{turn.evidence.join('\n')}</Text> : null}
          </View></FadeIn>
        ))}
        {typing ? <TypingDots /> : null}
      </ScrollView>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(PROMPTS[path] ?? PROMPTS['/']).map((prompt, index) => chip(prompt, () => { ask(prompt); }, false, `prompt-${index}`))}</View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <GlassInput value={text} onChangeText={setText} maxLength={200} accessibilityLabel="Your question" placeholder="Ask a question" onSubmitEditing={() => { ask(text); }} style={{ flex: 1 }} />
        {chip('Send', () => { ask(text); }, true)}
      </View>
    </View>
    </FadeIn>
    </KeyboardAvoidingView></>
  );
}
