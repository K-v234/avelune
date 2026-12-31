import { datesBetween, variability, weekly } from '../analytics';

describe('insight analytics', () => {
  it('leaves empty weeks out instead of showing zero', () => {
    const rows = weekly([{ date: '2026-03-20', value: 100 }, { date: '2026-03-19', value: 300 }], '2026-03-20', 'average');
    expect(rows).toEqual([{ start: '2026-03-14', value: 200, days: 2 }]);
  });
  it('lists every day in a range', () => {
    expect(datesBetween('2026-02-27', '2026-03-02')).toHaveLength(4);
  });
  it('needs three cycles before reporting variability', () => {
    expect(variability([28, 30])).toBeNull();
    expect(variability([28, 30, 27])).toBe(3);
  });
});
