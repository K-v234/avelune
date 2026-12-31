import { useRef } from 'react';
import { PanResponder } from 'react-native';

type Direction = 'left' | 'right' | 'down';

export function swipeDirection(dx: number, dy: number): Direction | null {
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) return dx < 0 ? 'left' : 'right';
  if (dy > 70 && dy > Math.abs(dx) * 1.5) return 'down';
  return null;
}

/** Claims only clear drags, so taps still reach the buttons underneath. Buttons remain the accessible route. */
export function useSwipe(onSwipe: (direction: Direction) => void) {
  const latest = useRef(onSwipe);
  latest.current = onSwipe;
  return useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 16 || g.dy > 16,
    onPanResponderRelease: (_, g) => { const direction = swipeDirection(g.dx, g.dy); if (direction) latest.current(direction); },
  })).current.panHandlers;
}
