export type ReminderId = 'breakfast' | 'midMorning' | 'lunch' | 'evening' | 'night';
export type ReminderConfig = { id: ReminderId; label: string; hour: number; minute: number; enabled: boolean; title: string; body: string };
export const DEFAULT_REMINDERS: ReminderConfig[] = [
  { id: 'breakfast', label: 'Breakfast check-in', hour: 8, minute: 0, enabled: false, title: 'A gentle morning check-in', body: 'Take a moment for breakfast and a little care.' },
  { id: 'midMorning', label: 'Mid-morning pause', hour: 10, minute: 30, enabled: false, title: 'A small pause', body: 'Stretch, sip some water, and check how you feel.' },
  { id: 'lunch', label: 'Lunch check-in', hour: 13, minute: 0, enabled: false, title: 'Time for lunch', body: 'Make space for a nourishing lunch break.' },
  { id: 'evening', label: 'Evening reset', hour: 18, minute: 0, enabled: false, title: 'An evening reset', body: 'Pause for a little movement or a quiet moment.' },
  { id: 'night', label: 'Night wind-down', hour: 21, minute: 30, enabled: false, title: 'Night wind-down', body: 'Take a breath and get ready to rest.' },
];
export function formatReminderTime(hour: number, minute: number): string {
  if (!Number.isInteger(hour) || hour < 0 || hour > 23 || !Number.isInteger(minute) || minute < 0 || minute > 59) throw new Error('Reminder time is invalid.');
  const suffix = hour < 12 ? 'AM' : 'PM';
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${String(minute).padStart(2, '0')} ${suffix}`;
}
export function validateReminderConfig(config: ReminderConfig[]): void {
  if (config.length !== DEFAULT_REMINDERS.length) throw new Error('Reminder configuration is incomplete.');
  const ids = new Set<string>();
  for (const item of config) {
    if (!DEFAULT_REMINDERS.some(defaultItem => defaultItem.id === item.id) || ids.has(item.id)) throw new Error('Reminder configuration contains an unknown or duplicate reminder.');
    ids.add(item.id);
    formatReminderTime(item.hour, item.minute);
    if (typeof item.enabled !== 'boolean') throw new Error('Reminder enabled state is invalid.');
  }
}
