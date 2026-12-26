import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import { DATABASE_SCHEMA_VERSION, INITIAL_SCHEMA } from './schema';

const KEY_NAME = 'avelune_db_key_v1';

async function getOrCreateDatabaseKey(): Promise<string> {
  let key = await SecureStore.getItemAsync(KEY_NAME);
  if (key) {
    if (!/^[a-f0-9]{64}$/i.test(key)) throw new Error('Avelune database key is invalid. Access stopped to protect existing data.');
    return key;
  }
  const bytes = await Crypto.getRandomBytesAsync(32);
  key = Array.from(bytes).map(byte => byte.toString(16).padStart(2, '0')).join('');
  await SecureStore.setItemAsync(KEY_NAME, key, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  return key;
}

export async function initializeDatabase(db: SQLite.SQLiteDatabase): Promise<void> {
  const key = await getOrCreateDatabaseKey();
  // Key must be the first database operation on this connection.
  await db.execAsync(`PRAGMA key = "x'${key}'";`);
  const cipher = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version;');
  if (!cipher?.cipher_version) throw new Error('Encrypted database support is unavailable. Install an Avelune native development build.');

  const existingVersion = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
  if (existingVersion && existingVersion.user_version > DATABASE_SCHEMA_VERSION) {
    throw new Error('This database was created by a newer Avelune version. Update the app before opening it.');
  }
  await db.withTransactionAsync(async () => {
    await db.execAsync(INITIAL_SCHEMA);
    await db.execAsync(`PRAGMA user_version = ${DATABASE_SCHEMA_VERSION};`);
  });
  await db.execAsync('PRAGMA foreign_keys = ON;');
}
