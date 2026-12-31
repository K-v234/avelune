import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { usePreferences } from './preferences';

/** True when the phone asks apps to remove animations. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  const { motion } = usePreferences();
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced).catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => subscription.remove();
  }, []);
  return reduced || motion === 'off';
}
