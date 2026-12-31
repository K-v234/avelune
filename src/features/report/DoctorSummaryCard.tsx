import { Text } from '@/components/Type';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { useSQLiteContext } from 'expo-sqlite';
import { DateField } from '@/components/DateField';
import { colors, radius } from '@/constants/theme';
import { Panel } from '@/features/insights/Charts';
import { addDays, toLocalDate } from '@/lib/date';
import { buildSummary, CATEGORIES, DEFAULT_CATEGORIES, summaryHtml, type Category, type Section } from './doctorSummary';

export function DoctorSummaryCard() {
  const db = useSQLiteContext();
  const today = toLocalDate(new Date());
  const [from, setFrom] = useState<string>(addDays(today, -89));
  const [to, setTo] = useState<string>(today);
  const [chosen, setChosen] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [preview, setPreview] = useState<Section[] | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try { await task(); }
    catch (error) { Alert.alert('Could not create summary', error instanceof Error ? error.message : 'Please try again.'); }
    finally { setBusy(false); }
  }
  const toggle = (id: Category) => {
    setPreview(null);
    setChosen(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  };
  const exportPdf = () => run(async () => {
    if (!await Sharing.isAvailableAsync()) throw new Error('Sharing is not available on this device.');
    // Built again so the file matches what is recorded right now.
    const { uri } = await Print.printToFileAsync({ html: summaryHtml(await buildSummary(db, from, to, chosen), from, to) });
    const file = new File(uri);
    const named = new File(Paths.cache, `avelune-summary-${to}.pdf`);
    if (named.exists) named.delete();
    file.move(named);
    try { await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: 'Share summary' }); }
    finally { if (file.exists) file.delete(); }
  });
  const button = (label: string, onPress: () => void) => (
    <Pressable hitSlop={6} accessibilityRole="button" disabled={busy || !chosen.length} onPress={onPress} style={{ minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: radius.control, backgroundColor: colors.plumDark, opacity: busy || !chosen.length ? 0.5 : 1 }}>
      <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );

  return (
    <Panel title="Doctor summary" hint="Choose what to include. Your journal and love notes are never added.">
      <DateField label="From" value={from} onChange={value => { setFrom(value); setPreview(null); }} />
      <DateField label="To" value={to} onChange={value => { setTo(value); setPreview(null); }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {CATEGORIES.map(item => {
          const on = chosen.includes(item.id);
          return (
            <Pressable hitSlop={6} key={item.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => toggle(item.id)} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 24, backgroundColor: on ? colors.plumDark : colors.lilac }}>
              <Text style={{ color: on ? '#FFFFFF' : colors.ink, fontSize: 12 }}>{on ? '✓ ' : ''}{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {button('Preview summary', () => { run(async () => setPreview(await buildSummary(db, from, to, chosen))); })}
      {preview?.map(section => (
        <View key={section.title} style={{ gap: 3 }}>
          <Text style={{ color: colors.ink, fontWeight: '700' }}>{section.title}</Text>
          {section.lines.slice(0, 20).map((line, index) => <Text key={index} style={{ color: colors.inkSoft, fontSize: 12 }}>{line}</Text>)}
          {section.lines.length > 20 ? <Text style={{ color: colors.muted, fontSize: 11 }}>{section.lines.length - 20} more lines in the PDF</Text> : null}
        </View>
      ))}
      {preview ? button('Share as PDF', () => { exportPdf(); }) : null}
      <Text style={{ color: colors.muted, fontSize: 11 }}>The PDF is not encrypted. Send it only to people you trust.</Text>
    </Panel>
  );
}
