import { Text } from '@/components/Type';
import { useState } from 'react';

import { Card } from '@/components/Card';
import { Bouncy, FadeIn } from '@/components/Motion';
import { colors } from '@/constants/theme';
import type { LoveNote } from './notes';

/** Today's note stays sealed until she taps it. */
export function NoteReveal({ note }: { note: LoveNote }) {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <Card style={{ borderColor: colors.blush, alignItems: 'center' }}>
      {openId === note.id ? (
        <FadeIn><Text style={{ color: colors.ink, fontSize: 18, lineHeight: 27, textAlign: 'center' }}>{note.text}</Text></FadeIn>
      ) : (
        <Bouncy label="Open your note" onPress={() => setOpenId(note.id)}>
          <Text style={{ fontSize: 40 }}>💌</Text>
          <Text style={{ color: colors.blush, fontWeight: '700' }}>A note is waiting for you. Tap to open.</Text>
        </Bouncy>
      )}
    </Card>
  );
}
