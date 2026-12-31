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
  it('expects everything from a version 8 backup', () => {
    expect(columnsForVersion(8).symptom_entries).toContain('location');
    expect(columnsForVersion(8).journal_entries).toBeDefined();
  });
});
