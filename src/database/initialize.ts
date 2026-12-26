import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { DATABASE_SCHEMA_VERSION, INITIAL_SCHEMA, MIGRATIONS } from './schema';

const KEY_NAME = 'avelune_db_key_v1';

export function assertSafeToCreateDatabaseKey(databaseFileExists: boolean, databaseFileSize: number): void {
  if (databaseFileExists && databaseFileSize > 0) {
    throw new Error('Avelune’s encryption key is missing for an existing database. The app will not generate a replacement key or overwrite your journal. Restore the original device key or recover from an encrypted backup.');
  }
}

async function getOrCreateDatabaseKey(db: SQLite.SQLiteDatabase): Promise<string> {
  let key = await SecureStore.getItemAsync(KEY_NAME);
  if (key) {
    if (!/^[a-f0-9]{64}$/i.test(key)) throw new Error('Avelune database key is invalid. Access stopped to protect existing data.');
    return key;
  }
  if (db.databasePath && db.databasePath !== ':memory:') {
    const existingFile = new File(db.databasePath);
    if (existingFile.exists) {
      const size = existingFile.info().size ?? 0;
      assertSafeToCreateDatabaseKey(true, size);
    }
  }
  const bytes = await Crypto.getRandomBytesAsync(32);
  key = Array.from(bytes).map(byte => byte.toString(16).padStart(2, '0')).join('');
  await SecureStore.setItemAsync(KEY_NAME, key, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  return key;
}

async function assertDatabaseIntegrity(db: SQLite.SQLiteDatabase, phase: string): Promise<void> {
  const quickCheck = await db.getAllAsync<{ quick_check: string }>('PRAGMA quick_check;');
  if (quickCheck.length !== 1 || quickCheck[0].quick_check !== 'ok') {
    throw new Error(`Avelune database integrity check failed during ${phase}. Access stopped to protect your records.`);
  }
  const foreignKeyIssues = await db.getAllAsync<{ table: string; rowid: number; parent: string; fkid: number }>('PRAGMA foreign_key_check;');
  if (foreignKeyIssues.length) {
    const first = foreignKeyIssues[0];
    throw new Error(`Avelune found an inconsistent relationship in ${first.table}. Access stopped to protect your records.`);
  }
}

export async function initializeDatabase(db: SQLite.SQLiteDatabase): Promise<void> {
  const key = await getOrCreateDatabaseKey(db);
  await db.execAsync(`PRAGMA key = "x'${key}'";`);
  const cipher = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version;');
  if (!cipher?.cipher_version) throw new Error('Encrypted database support is unavailable. Install an Avelune native development build.');

  // Enforce relational integrity before applying migrations or exposing repositories.
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await db.execAsync('PRAGMA busy_timeout = 5000;');
  const current = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
  const version = current?.user_version ?? 0;
  if (version > DATABASE_SCHEMA_VERSION) throw new Error('This database belongs to a newer Avelune version. Update the app before opening it.');

  await db.withTransactionAsync(async () => {
    if (version === 0) {
      await db.execAsync(INITIAL_SCHEMA);
    } else {
      for (let next = version + 1; next <= DATABASE_SCHEMA_VERSION; next += 1) {
        const migration = MIGRATIONS[next - 1];
        if (!migration) throw new Error(`Missing database migration from version ${next - 1}.`);
        await db.execAsync(migration);
      }
    }
    await db.execAsync(`PRAGMA user_version = ${DATABASE_SCHEMA_VERSION};`);
  });

  await db.execAsync('PRAGMA foreign_keys = ON;');
  await assertDatabaseIntegrity(db, 'startup');
}
