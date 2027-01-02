import { daysUntilNext, parseTime, reliefSummary } from '../dates';

describe('keepsake helpers', () => {
  it('counts to the next yearly date', () => {
    expect(daysUntilNext('2000-01-05', '2027-01-02')).toBe(3);
    expect(daysUntilNext('2000-01-01', '2027-01-02')).toBe(364);
    expect(daysUntilNext('2000-01-02', '2027-01-02')).toBe(0);
  });
  it('accepts only real times', () => {
    expect(parseTime('9:05')).toEqual({ hour: 9, minute: 5 });
    expect(parseTime('24:00')).toBeNull();
  });
  it('ranks what helped', () => {
    expect(reliefSummary([{ title: 'Heat', done: 1 }, { title: 'Rest', done: 0 }, { title: 'Heat', done: 0 }])[0]).toEqual({ title: 'Heat', helped: 1, tried: 2 });
  });
});
