jest.mock('expo-file-system', () => ({}));
jest.mock('expo-document-picker', () => ({}));
jest.mock('expo-crypto', () => ({}));
import { columnsForVersion } from '../encryptedBackup';

describe('restoring older backups', () => {
  it('reads a version 7 backup without the newer table and columns', () => {
    const old = columnsForVersion(7);
    expect(old.journal_entries).toBeUndefined();
    expect(old.symptom_entries).toEqual(['id', 'date', 'symptom', 'severity', 'note', 'created_at', 'updated_at']);
  });
  it('reads a version 8 backup without the tracker tables', () => {
    expect(columnsForVersion(8).water_logs).toBeUndefined();
    expect(columnsForVersion(8).meal_entries).not.toContain('time');
    expect(columnsForVersion(9).water_logs).toBeDefined();
  });
  it('keeps the version 8 journal', () => {
    expect(columnsForVersion(8).symptom_entries).toContain('location');
    expect(columnsForVersion(8).journal_entries).toBeDefined();
  });
});
