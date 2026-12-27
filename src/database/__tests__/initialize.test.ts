import { assertSafeToCreateDatabaseKey } from '../keyRecovery';

describe('database encryption key recovery guard', () => {
  it('allows first-run key creation when no database file exists', () => {
    expect(() => assertSafeToCreateDatabaseKey(false, 0)).not.toThrow();
  });

  it('allows key creation for an existing zero-byte database file', () => {
    expect(() => assertSafeToCreateDatabaseKey(true, 0)).not.toThrow();
  });

  it('refuses to replace a missing key when an existing database contains bytes', () => {
    expect(() => assertSafeToCreateDatabaseKey(true, 4096)).toThrow('will not generate a replacement key');
  });
});
