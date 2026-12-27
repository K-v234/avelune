import {
  assertIntegrityResults,
  assertNoForeignKeyViolations,
  validateBackupPassphrase,
} from '../encryptedBackup';

describe('encrypted backup validation', () => {
  it('accepts a strong passphrase without modifying it', () => {
    expect(() => validateBackupPassphrase('correct horse battery')).not.toThrow();
  });
  it('rejects short passphrases', () => {
    expect(() => validateBackupPassphrase('too-short')).toThrow('between 12 and 128 characters');
  });
  it('rejects overlong passphrases', () => {
    expect(() => validateBackupPassphrase('a'.repeat(129))).toThrow('between 12 and 128 characters');
  });
  it('rejects null bytes', () => {
    expect(() => validateBackupPassphrase('twelve chars\u0000')).toThrow('unsupported character');
  });
  it('preserves leading and trailing spaces in a valid passphrase', () => {
    expect(() => validateBackupPassphrase('  keep spaces  ')).not.toThrow();
  });
  it('requires a clean SQLite integrity result', () => {
    expect(() => assertIntegrityResults([{ integrity_check: 'ok' }], 'Backup')).not.toThrow();
    expect(() => assertIntegrityResults([{ integrity_check: 'corrupt' }], 'Backup')).toThrow('integrity verification');
    expect(() => assertIntegrityResults([], 'Backup')).toThrow('integrity verification');
  });
  it('rejects backups with foreign-key violations', () => {
    expect(() => assertNoForeignKeyViolations([], 'Backup')).not.toThrow();
    expect(() => assertNoForeignKeyViolations([{ table: 'period_days', rowid: 4, parent: 'cycles', fkid: 0 }], 'Backup')).toThrow('period_days');
  });
});
