import { DEFAULT_REMINDERS, formatReminderTime, isQuiet, validateReminderConfig } from '../reminderConfig';
describe('reminder configuration', () => {
  it('keeps all reminders off until the user opts in', () => {
    expect(DEFAULT_REMINDERS.map(item => item.enabled)).toEqual(Array(8).fill(false));
    expect(DEFAULT_REMINDERS.map(item => [item.hour, item.minute])).toEqual([[8, 0], [10, 30], [13, 0], [18, 0], [21, 30], [15, 0], [20, 30], [12, 0]]);
    expect(() => validateReminderConfig(DEFAULT_REMINDERS)).not.toThrow();
  });
  it('formats 12-hour times and rejects invalid values', () => {
    expect(formatReminderTime(0, 5)).toBe('12:05 AM');
    expect(formatReminderTime(13, 0)).toBe('1:00 PM');
    expect(formatReminderTime(21, 30)).toBe('9:30 PM');
    expect(() => formatReminderTime(24, 0)).toThrow();
  });
  it('understands quiet hours across midnight', () => {
    const quiet = { start: '22:00', end: '07:00' };
    expect(isQuiet(23, 0, quiet)).toBe(true);
    expect(isQuiet(6, 59, quiet)).toBe(true);
    expect(isQuiet(7, 0, quiet)).toBe(false);
    expect(isQuiet(23, 0, null)).toBe(false);
  });
  it('rejects duplicate reminder identifiers', () => {
    expect(() => validateReminderConfig([ ...DEFAULT_REMINDERS.slice(0, 7), { ...DEFAULT_REMINDERS[0] }])).toThrow();
  });
});
