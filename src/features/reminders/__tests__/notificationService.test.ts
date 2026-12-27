import * as Notifications from 'expo-notifications';
import { DEFAULT_REMINDERS } from '../reminderConfig';
import { cancelAveluneReminders, syncReminderNotifications } from '../notificationService';

jest.mock('expo-notifications', () => ({
  getAllScheduledNotificationsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  setNotificationHandler: jest.fn(),
  SchedulableTriggerInputTypes: { DAILY: 'daily' },
  AndroidImportance: { DEFAULT: 3, LOW: 2 },
  IosAuthorizationStatus: { PROVISIONAL: 3 },
}));

const notifications = Notifications as jest.Mocked<typeof Notifications>;
const previousReminder = {
  identifier: 'avelune-reminder-breakfast',
  content: { title: 'Previous title', body: 'Previous body' },
  trigger: { type: 'daily', hour: 8, minute: 0 },
} as any;

describe('local reminder notification scheduling', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    notifications.getAllScheduledNotificationsAsync.mockResolvedValue([
      previousReminder,
      { identifier: 'another-app-notification' } as any,
    ]);
    notifications.cancelScheduledNotificationAsync.mockResolvedValue(undefined);
    notifications.scheduleNotificationAsync.mockResolvedValue('scheduled-id');
  });

  it('cancels only Avelune-managed notifications and schedules enabled reminders daily', async () => {
    const config = DEFAULT_REMINDERS.map(item => ({ ...item, enabled: item.id === 'breakfast' || item.id === 'night' }));
    await syncReminderNotifications(config);
    expect(notifications.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
    expect(notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('avelune-reminder-breakfast');
    expect(notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
    expect(notifications.scheduleNotificationAsync).toHaveBeenNthCalledWith(1, expect.objectContaining({
      identifier: 'avelune-reminder-breakfast',
      content: expect.objectContaining({ title: DEFAULT_REMINDERS[0].title, sound: false }),
      trigger: expect.objectContaining({ type: 'daily', hour: 8, minute: 0 }),
    }));
    expect(notifications.scheduleNotificationAsync).toHaveBeenNthCalledWith(2, expect.objectContaining({
      identifier: 'avelune-reminder-night',
      trigger: expect.objectContaining({ type: 'daily', hour: 21, minute: 30 }),
    }));
  });

  it('schedules nothing when all reminders are opted out', async () => {
    await syncReminderNotifications(DEFAULT_REMINDERS.map(item => ({ ...item })));
    expect(notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('rolls back to the previous Avelune schedule if replacement scheduling fails', async () => {
    notifications.getAllScheduledNotificationsAsync
      .mockResolvedValueOnce([previousReminder, { identifier: 'another-app-notification' } as any])
      .mockResolvedValueOnce([]);
    notifications.scheduleNotificationAsync
      .mockRejectedValueOnce(new Error('Android scheduler unavailable'))
      .mockResolvedValueOnce('restored-id');
    const config = DEFAULT_REMINDERS.map(item => ({ ...item, enabled: item.id === 'night' }));
    await expect(syncReminderNotifications(config)).rejects.toThrow('Android scheduler unavailable');
    expect(notifications.scheduleNotificationAsync).toHaveBeenNthCalledWith(2, expect.objectContaining({
      identifier: previousReminder.identifier,
      content: expect.objectContaining(previousReminder.content),
      trigger: previousReminder.trigger,
    }));
  });

  it('cancels all and only app-owned reminders when clearing them', async () => {
    notifications.getAllScheduledNotificationsAsync.mockResolvedValue([
      { identifier: 'avelune-reminder-breakfast' } as any,
      { identifier: 'avelune-reminder-night' } as any,
      { identifier: 'other-app-reminder' } as any,
    ]);
    await cancelAveluneReminders();
    expect(notifications.cancelScheduledNotificationAsync.mock.calls.map(call => call[0])).toEqual([
      'avelune-reminder-breakfast', 'avelune-reminder-night',
    ]);
  });
});
