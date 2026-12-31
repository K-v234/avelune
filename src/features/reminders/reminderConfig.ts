export type ReminderId = 'breakfast' | 'midMorning' | 'lunch' | 'evening' | 'night' | 'hydration' | 'reflection' | 'custom';
export type ReminderConfig = { id: ReminderId; label: string; hour: number; minute: number; enabled: boolean; title: string; body: string };
export const DEFAULT_REMINDERS: ReminderConfig[] = [
  { id: 'breakfast', label: 'Breakfast check-in', hour: 8, minute: 0, enabled: false, title: 'A gentle morning check-in', body: 'Take a moment for breakfast and a little care.' },
  { id: 'midMorning', label: 'Mid-morning pause', hour: 10, minute: 30, enabled: false, title: 'A small pause', body: 'Stretch, sip some water, and check how you feel.' },
  { id: 'lunch', label: 'Lunch check-in', hour: 13, minute: 0, enabled: false, title: 'Time for lunch', body: 'Make space for a nourishing lunch break.' },
  { id: 'evening', label: 'Evening reset', hour: 18, minute: 0, enabled: false, title: 'An evening reset', body: 'Pause for a little movement or a quiet moment.' },
  { id: 'night', label: 'Night wind-down', hour: 21, minute: 30, enabled: false, title: 'Night wind-down', body: 'Take a breath and get ready to rest.' },
  { id: 'hydration', label: 'Water reminder', hour: 15, minute: 0, enabled: false, title: 'A sip of water', body: 'Have a glass of water when you can.' },
  { id: 'reflection', label: 'Daily reflection', hour: 20, minute: 30, enabled: false, title: 'How was today?', body: 'A line in your journal, if you feel like it.' },
  { id: 'custom', label: 'Your own reminder', hour: 12, minute: 0, enabled: false, title: 'Avelune', body: 'Your reminder.' },
];
export function formatReminderTime(hour: number, minute: number): string {
  if (!Number.isInteger(hour) || hour < 0 || hour > 23 || !Number.isInteger(minute) || minute < 0 || minute > 59) throw new Error('Reminder time is invalid.');
  const suffix = hour < 12 ? 'AM' : 'PM';
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${String(minute).padStart(2, '0')} ${suffix}`;
}
export interface QuietHours { start: string; end: string }

/** True when the time falls inside quiet hours, which may cross midnight. */
export function isQuiet(hour: number, minute: number, quiet: QuietHours | null): boolean {
  if (!quiet) return false;
  const at = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  return quiet.start <= quiet.end ? at >= quiet.start && at < quiet.end : at >= quiet.start || at < quiet.end;
}

export function validateReminderConfig(config: unknown): asserts config is ReminderConfig[] {
  if (!Array.isArray(config) || config.length !== DEFAULT_REMINDERS.length) {
    throw new Error('Reminder configuration is incomplete.');
  }
  const ids = new Set<string>();
  for (const raw of config) {
    if (!raw || typeof raw !== 'object') throw new Error('Reminder configuration contains an invalid item.');
    const item = raw as Partial<ReminderConfig>;
    if (typeof item.id !== 'string' || !DEFAULT_REMINDERS.some(defaultItem => defaultItem.id === item.id) || ids.has(item.id)) {
      throw new Error('Reminder configuration contains an unknown or duplicate reminder.');
    }
    ids.add(item.id);
    formatReminderTime(item.hour as number, item.minute as number);
    if (typeof item.enabled !== 'boolean') throw new Error('Reminder enabled state is invalid.');
    for (const field of ['label', 'title', 'body'] as const) {
      if (typeof item[field] !== 'string' || !item[field].trim() || item[field].length > 160) {
        throw new Error(`Reminder ${field} is invalid.`);
      }
    }
  }
}
