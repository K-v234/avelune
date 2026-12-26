import { DEFAULT_REMINDERS, formatReminderTime, validateReminderConfig } from '../reminderConfig';
describe('reminder configuration', () => {
  it('keeps all reminders off until the user opts in', () => {
    expect(DEFAULT_REMINDERS.map(item => item.enabled)).toEqual([false, false, false, false, false]);
    expect(DEFAULT_REMINDERS.map(item => [item.hour, item.minute])).toEqual([[8, 0], [10, 30], [13, 0], [18, 0], [21, 30]]);
    expect(() => validateReminderConfig(DEFAULT_REMINDERS)).not.toThrow();
  });
  it('formats 12-hour times and rejects invalid values', () => {
    expect(formatReminderTime(0, 5)).toBe('12:05 AM');
    expect(formatReminderTime(13, 0)).toBe('1:00 PM');
    expect(formatReminderTime(21, 30)).toBe('9:30 PM');
    expect(() => formatReminderTime(24, 0)).toThrow();
  });
  it('rejects duplicate reminder identifiers', () => {
    expect(() => validateReminderConfig([ ...DEFAULT_REMINDERS.slice(0, 4), { ...DEFAULT_REMINDERS[0] }])).toThrow();
  });
});
