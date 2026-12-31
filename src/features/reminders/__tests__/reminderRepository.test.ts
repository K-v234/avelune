import type { SQLiteDatabase } from 'expo-sqlite';
import { DEFAULT_REMINDERS } from '../reminderConfig';
import { getReminderConfigState, saveReminderConfig } from '../reminderRepository';

function database(value: string | null) {
  const getFirstAsync = jest.fn().mockResolvedValue(value === null ? null : { value });
  const runAsync = jest.fn().mockResolvedValue({ changes: 1 });
  return { db: { getFirstAsync, runAsync } as unknown as SQLiteDatabase, getFirstAsync, runAsync };
}
describe('reminder preference persistence', () => {
  it('uses opt-in defaults when no saved preference exists', async () => {
    const { db } = database(null);
    const state = await getReminderConfigState(db);
    expect(state.config).toEqual(DEFAULT_REMINDERS);
    expect(state.recoveredFromInvalidData).toBe(false);
  });
  it('reports malformed saved preferences instead of silently pretending they were saved defaults', async () => {
    const { db } = database('{not-json');
    const result = await getReminderConfigState(db);
    expect(result.config).toEqual(DEFAULT_REMINDERS);
    expect(result.recoveredFromInvalidData).toBe(true);
  });
  it('reports invalid or incomplete entries as a recoverable settings issue', async () => {
    const { db } = database(JSON.stringify([{ id: 'breakfast', enabled: true }]));
    expect((await getReminderConfigState(db)).recoveredFromInvalidData).toBe(true);
  });
  it('keeps older five-reminder settings and adds the new ones', async () => {
    const old = DEFAULT_REMINDERS.slice(0, 5).map(item => ({ ...item, enabled: item.id === 'lunch' }));
    const state = await getReminderConfigState(database(JSON.stringify(old)).db);
    expect(state.recoveredFromInvalidData).toBe(false);
    expect(state.config).toHaveLength(8);
    expect(state.config[2].enabled).toBe(true);
  });
  it('validates and persists a complete preference list', async () => {
    const { db, runAsync } = database(null);
    const config = DEFAULT_REMINDERS.map(item => ({ ...item, enabled: item.id === 'lunch' }));
    await saveReminderConfig(db, config);
    expect(runAsync).toHaveBeenCalledWith(expect.any(String), 'daily_reminders_v1', JSON.stringify(config), expect.any(String));
  });
});
