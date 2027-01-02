import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { requestReminderPermission } from '@/features/reminders/notificationService';
import type { Keepsake } from './keepsakeRepository';
import { parseTime } from './dates';

const MEDICINE_PREFIX = 'avelune-med-';
const channel = Platform.OS === 'android' ? { channelId: 'wellness-reminders' } : {};

/** One daily reminder per medicine. The wording never names the medicine on the lock screen. */
export async function syncMedicineReminders(medicines: Keepsake[]): Promise<boolean> {
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(existing.filter(item => item.identifier.startsWith(MEDICINE_PREFIX)).map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)));
  if (!medicines.length) return true;
  if (!(await requestReminderPermission())) return false;
  for (const item of medicines) {
    const time = parseTime(item.body ?? '');
    if (!time) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: `${MEDICINE_PREFIX}${item.id}`,
      content: { title: 'Avelune', body: 'A little care reminder.', sound: false },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, ...time, ...channel },
    });
  }
  return true;
}

export async function startTimer(id: 'heat' | 'change', minutes: number): Promise<boolean> {
  if (!(await requestReminderPermission())) return false;
  await Notifications.scheduleNotificationAsync({
    identifier: `avelune-timer-${id}`,
    content: { title: 'Avelune', body: id === 'heat' ? 'Time to take a break from the warmth.' : 'A gentle check-in for you.', sound: false },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: minutes * 60, ...channel },
  });
  return true;
}

export const stopTimer = (id: 'heat' | 'change') => Notifications.cancelScheduledNotificationAsync(`avelune-timer-${id}`);
