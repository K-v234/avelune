import { validateBackupPassphrase } from '../encryptedBackup';

describe('encrypted backup passphrase validation', () => {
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
});
