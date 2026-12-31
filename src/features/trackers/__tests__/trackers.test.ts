import { parseTime, saveActivity, sleepMinutes } from '../trackerRepository';

describe('trackers', () => {
  it('reads times and sleep across midnight', () => {
    expect(parseTime('7:05')).toBe('07:05');
    expect(sleepMinutes('23:00', '06:30')).toBe(450);
    expect(sleepMinutes('13:00', '14:00')).toBe(60);
    expect(() => parseTime('25:00')).toThrow('HH:MM');
    expect(() => sleepMinutes('08:00', '08:00')).toThrow('same');
  });
  it('rejects a bad activity before writing', async () => {
    const db = {} as never;
    await expect(saveActivity(db, { date: '2026-01-01', type: ' ', minutes: 10, intensity: 'gentle' })).rejects.toThrow('Name');
    await expect(saveActivity(db, { date: '2026-01-01', type: 'Walk', minutes: 0, intensity: 'gentle' })).rejects.toThrow('Duration');
  });
});
