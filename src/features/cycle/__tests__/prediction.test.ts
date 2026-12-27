import { buildForecast } from '../prediction';
import { formatReport } from '@/features/report/report';
import { topPeriodSymptoms } from '@/features/symptoms/periodSymptoms';

const cycle = (id: number, start_date: string, end_date: string | null) => ({ id, start_date, end_date, created_at: start_date, updated_at: start_date });
const history = [cycle(1, '2026-10-01', '2026-10-05'), cycle(2, '2026-10-29', '2026-11-02'), cycle(3, '2026-11-26', '2026-11-30')];

describe('forecast', () => {
  it('is empty without history', () => expect(buildForecast([], '2026-12-01')).toBeNull());
  it('derives next period and fertile window', () => {
    expect(buildForecast(history, '2026-12-09')).toMatchObject({
      cycleDay: 14, cycleLength: 28, periodLength: 5, nextStart: '2026-12-24',
      ovulation: '2026-12-10', fertileStart: '2026-12-05', fertileEnd: '2026-12-11', phase: 'fertile', lateDays: 0,
    });
  });
  it('says late instead of quoting a past date as upcoming', () => {
    expect(buildForecast(history, '2026-12-27')).toMatchObject({ phase: 'late', lateDays: 3 });
  });
  it('labels the 28-day assumption when there is one period', () => {
    expect(buildForecast([history[0]], '2026-10-03')).toMatchObject({ basedOn: 0, cycleLength: 28 });
  });
});

describe('summaries', () => {
  const symptoms = [{ id: 1, date: '2026-11-27', symptom: 'cramps' as const, severity: 4, note: null, created_at: '', updated_at: '' }];
  it('writes a doctor summary', () => {
    expect(formatReport([...history].reverse(), symptoms, '2026-12-27')).toContain('2026-11-27: Cramps 4/5');
  });
  it('ranks symptoms on period days', () => {
    expect(topPeriodSymptoms(history, symptoms)).toEqual([{ symptom: 'cramps', days: 1, severity: 4 }]);
  });
});
