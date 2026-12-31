import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { isQuiet, type QuietHours, type ReminderConfig } from './reminderConfig';
const CHANNEL_ID = 'wellness-reminders';
const GENTLE_CHANNEL_ID = 'wellness-reminders-gentle';
const IDENTIFIER_PREFIX = 'avelune-reminder-';
let handlerConfigured = false;
const PERIOD_ALERT_ID = 'avelune-period-alert';

/** One discreet heads-up at 9 AM, two days before the estimated start. Pass null to cancel. */
export async function syncPeriodAlert(predictedStart: string | null): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(PERIOD_ALERT_ID);
  if (!predictedStart) return;
  const [year, month, day] = predictedStart.split('-').map(Number);
  const date = new Date(year, month - 1, day - 2, 9, 0, 0);
  if (date.getTime() <= Date.now()) return;
  await ensureAndroidChannels();
  await Notifications.scheduleNotificationAsync({
    identifier: PERIOD_ALERT_ID,
    content: { title: 'Avelune', body: 'A little heads-up for the next few days.', sound: false },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}) },
  });
}
async function ensureAndroidChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, { name: 'Wellness reminders', importance: Notifications.AndroidImportance.DEFAULT, vibrationPattern: [0, 180, 120, 180], lightColor: '#A98AC7' });
  await Notifications.setNotificationChannelAsync(GENTLE_CHANNEL_ID, { name: 'Gentle wellness reminders', importance: Notifications.AndroidImportance.LOW, vibrationPattern: [], lightColor: '#A98AC7' });
}
export async function requestReminderPermission(): Promise<boolean> {
  await ensureAndroidChannels();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted || requested.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}
export function configureNotificationPresentation(): void {
  if (handlerConfigured) return;
  Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });
  handlerConfigured = true;
}

type ScheduledReminder = Awaited<ReturnType<typeof Notifications.getAllScheduledNotificationsAsync>>[number];

async function restorePreviousSchedule(previous: ScheduledReminder[]): Promise<void> {
  const current = await Notifications.getAllScheduledNotificationsAsync();
  const currentManaged = current.filter(item => item.identifier.startsWith(IDENTIFIER_PREFIX));
  await Promise.all(currentManaged.map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)));
  for (const item of previous) {
    await Notifications.scheduleNotificationAsync({
      identifier: item.identifier,
      content: {
        title: item.content.title ?? 'Avelune reminder',
        body: item.content.body ?? '',
        sound: false,
      },
      trigger: item.trigger as Notifications.NotificationTriggerInput,
    });
  }
}

/** Roll back to the previous Avelune schedule if any replacement scheduling operation fails. */
export async function syncReminderNotifications(config: ReminderConfig[], gentleMode = false, quiet: QuietHours | null = null): Promise<void> {
  await ensureAndroidChannels();
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  const managed = existing.filter(item => item.identifier.startsWith(IDENTIFIER_PREFIX));
  try {
    await Promise.all(managed.map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)));
    for (const reminder of config) {
      if (!reminder.enabled || isQuiet(reminder.hour, reminder.minute, quiet)) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: `${IDENTIFIER_PREFIX}${reminder.id}`,
        content: { title: reminder.title, body: reminder.body, sound: false },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: reminder.hour, minute: reminder.minute,
          ...(Platform.OS === 'android' ? { channelId: gentleMode ? GENTLE_CHANNEL_ID : CHANNEL_ID } : {}) },
      });
    }
  } catch (error) {
    try {
      await restorePreviousSchedule(managed);
    } catch {
      throw new Error('Reminder update failed and Android could not restore the previous notification schedule. Reopen Profile and review your reminders.');
    }
    throw error;
  }
}
export async function cancelAveluneReminders(): Promise<void> {
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(existing.filter(item => item.identifier.startsWith(IDENTIFIER_PREFIX) || item.identifier === PERIOD_ALERT_ID).map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)));
}
