import { buildCycleReplays } from '../cycleReplay';
import type { CycleRecord, PeriodDayRecord } from '../cycleRepository';
const cycle = (id: number, start_date: string, end_date: string | null): CycleRecord => ({ id, start_date, end_date, created_at: 't', updated_at: 't' });
const flow = (id: number, cycle_id: number, date: string, level: PeriodDayRecord['flow']): PeriodDayRecord => ({ id, cycle_id, date, flow: level });
describe('Cycle Replay', () => {
  it('summarizes completed cycles from recorded flow, symptoms and wellness', () => {
    const result = buildCycleReplays(
      [cycle(2, '2026-02-01', '2026-02-05'), cycle(3, '2026-03-01', null), cycle(1, '2026-01-01', '2026-01-04')],
      { 2: [flow(1, 2, '2026-02-01', 'medium'), flow(2, 2, '2026-02-02', 'heavy')], 1: [flow(3, 1, '2026-01-01', 'light')] },
      [{ date: '2026-02-02', mood: 'good', energy: 4, stress: 2, water_ml: 500, sleep_minutes: 480, activity_minutes: 20, note: null, created_at: 't', updated_at: 't' }] as any,
      [{ id: 1, date: '2026-02-02', symptom: 'cramps', severity: 3, note: null, created_at: 't', updated_at: 't' }] as any,
      [{ id: 1, date: '2026-02-03', slot: 'evening', mood: 'okay', energy: 2, stress: 4, note: null, created_at: 't', updated_at: 't' }] as any,
    );
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({ id: 2, durationDays: 5, flowDays: 2, heavyFlowDays: 1, symptomEntries: 1, mostLoggedMood: 'good', averageEnergy: 3, averageSleepMinutes: 480 });
  });
  it('returns no replay for an active cycle', () => expect(buildCycleReplays([cycle(1, '2026-03-01', null)], {}, [], [], [])).toEqual([]));
  it('counts each calendar day once when several check-in slots were saved', () => {
    const result = buildCycleReplays(
      [cycle(1, '2026-02-01', '2026-02-04')],
      { 1: [flow(1, 1, '2026-02-01', 'light')] },
      [{ date: '2026-02-02', mood: 'good', energy: 4, stress: 2, water_ml: 0, sleep_minutes: 480, activity_minutes: null, note: null, created_at: 't', updated_at: 't' }] as any,
      [],
      [
        { id: 1, date: '2026-02-02', slot: 'morning', mood: 'low', energy: 2, stress: 4 },
        { id: 2, date: '2026-02-02', slot: 'evening', mood: 'okay', energy: 1, stress: 3 },
      ] as any,
    );
    expect(result[0].mostLoggedMood).toBe('okay');
    expect(result[0].averageEnergy).toBe(4);
  });

});
