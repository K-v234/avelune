import { swipeDirection } from '@/components/useSwipe';
import { DEFAULT_PREFERENCES, readPreferences } from '../preferences';

describe('preferences', () => {
  it('uses defaults for missing or damaged values', () => {
    expect(readPreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(readPreferences('{broken')).toEqual(DEFAULT_PREFERENCES);
    expect(readPreferences('{"accent":"rose","lockMinutes":999}')).toEqual({ ...DEFAULT_PREFERENCES, accent: 'rose' });
  });
});

describe('swipes', () => {
  it('ignores short or diagonal drags', () => {
    expect(swipeDirection(-90, 10)).toBe('left');
    expect(swipeDirection(5, 100)).toBe('down');
    expect(swipeDirection(30, 5)).toBeNull();
    expect(swipeDirection(80, 80)).toBeNull();
  });
});
