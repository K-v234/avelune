import { DEFAULT_PREFERENCES, readPreferences } from '../preferences';

describe('preferences', () => {
  it('uses defaults for missing or damaged values', () => {
    expect(readPreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(readPreferences('{broken')).toEqual(DEFAULT_PREFERENCES);
    expect(readPreferences('{"accent":"rose","lockMinutes":999}')).toEqual({ ...DEFAULT_PREFERENCES, accent: 'rose' });
  });
});
