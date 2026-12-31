import { Text } from '@/components/Type';
import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { useSQLiteContext } from 'expo-sqlite';
import { colors } from '@/constants/theme';
import { preferences } from '@/design/preferences';
import { getFlag } from './settings';

/** Covers the app until the phone's fingerprint, face or screen lock succeeds. */
export function LockGate({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [locked, setLocked] = useState<boolean | null>(null);
  const prompting = useRef(false);
  const unlocked = useRef(false);
  const leftAt = useRef(0);

  const unlock = useCallback(async () => {
    if (prompting.current) return;
    prompting.current = true;
    try {
      const result = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock Avelune' });
      if (result.success) { unlocked.current = true; setLocked(false); }
    } finally {
      prompting.current = false;
    }
  }, []);

  const check = useCallback(async () => {
    const enabled = await getFlag(db, 'app_lock');
    // If the phone's screen lock was removed, do not trap her out of her own journal.
    const secure = enabled && await LocalAuthentication.getEnrolledLevelAsync() !== LocalAuthentication.SecurityLevel.NONE;
    unlocked.current = !secure;
    setLocked(secure);
    if (secure) await unlock();
  }, [db, unlock]);

  useEffect(() => {
    check().catch(() => setLocked(true));
    let leftApp = false;
    const subscription = AppState.addEventListener('change', state => {
      if (prompting.current) return;
      if (state === 'background') {
        leftApp = true;
        leftAt.current = Date.now();
        getFlag(db, 'app_lock').then(enabled => { if (enabled) setLocked(true); }).catch(() => setLocked(true));
      } else if (state === 'active' && leftApp) {
        leftApp = false;
        // Only skips the prompt if she was already unlocked when she left.
        if (unlocked.current && Date.now() - leftAt.current < preferences().lockMinutes * 60_000) { setLocked(false); return; }
        check().catch(() => setLocked(true));
      }
    });
    return () => subscription.remove();
  }, [db, check]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {children}
      {locked !== false ? (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', gap: 18 }}>
          <Text style={{ color: colors.ink, fontSize: 26, fontWeight: '700' }}>Avelune is locked</Text>
          <Pressable hitSlop={6} accessibilityRole="button" onPress={() => { unlock().catch(() => undefined); }} style={{ backgroundColor: colors.plumDark, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 34 }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Unlock</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
