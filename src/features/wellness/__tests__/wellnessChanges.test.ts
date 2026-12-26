import { buildWellnessChanges } from '../wellnessPatterns';
import type { DailyWellness } from '../wellnessRepository';

function record(date: string, values: Partial<DailyWellness> = {}): DailyWellness {
  return {
    date, mood: null, energy: null, stress: null, water_ml: 0, sleep_minutes: null,
    activity_minutes: null, note: null, created_at: date, updated_at: date, ...values,
  };
}

describe('What Changed comparisons', () => {
  it('compares calendar windows and returns changes in averages', () => {
    const previous = [
      record('2026-11-28', { energy: 2, sleep_minutes: 360, water_ml: 600 }),
      record('2026-11-29', { energy: 3, sleep_minutes: 420, water_ml: 700 }),
      record('2026-11-30', { energy: 2, sleep_minutes: 390, water_ml: 800 }),
    ];
    const current = [
      record('2026-12-24', { energy: 4, sleep_minutes: 480, water_ml: 1000 }),
      record('2026-12-25', { energy: 4, sleep_minutes: 480, water_ml: 1100 }),
      record('2026-12-26', { energy: 5, sleep_minutes: 540, water_ml: 1200 }),
    ];
    const result = buildWellnessChanges([...current, ...previous], '2026-12-26');
    expect(result.energy).toEqual({ previous: 2.3, current: 4.3, difference: 2 });
    expect(result.sleepMinutes).toEqual({ previous: 390, current: 500, difference: 110 });
    expect(result.waterMl).toEqual({ previous: 700, current: 1100, difference: 400 });
  });

  it('withholds comparisons unless both windows have three observations', () => {
    const records = [
      record('2026-11-28', { energy: 2 }),
      record('2026-12-25', { energy: 4 }),
      record('2026-12-26', { energy: 5 }),
    ];
    expect(buildWellnessChanges(records, '2026-12-26').energy).toBeNull();
  });

  it('does not treat unmeasured water as zero', () => {
    const records = [
      ...['2026-11-28', '2026-11-29', '2026-11-30'].map(date => record(date, { water_ml: 0 })),
      ...['2026-12-24', '2026-12-25', '2026-12-26'].map(date => record(date, { water_ml: 0 })),
    ];
    expect(buildWellnessChanges(records, '2026-12-26').waterMl).toBeNull();
  });
});
