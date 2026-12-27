import type { SQLiteDatabase } from 'expo-sqlite';

const databaseTails = new WeakMap<SQLiteDatabase, Promise<void>>();

/**
 * Serializes app-owned operations on the same keyed SQLite connection.
 * This is required because Expo's exclusive transaction API opens a new
 * connection, which does not inherit Avelune's SQLCipher PRAGMA key.
 */
export async function withDatabaseLock<T>(db: SQLiteDatabase, operation: () => Promise<T>): Promise<T> {
  const previous = databaseTails.get(db) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>(resolve => { release = resolve; });
  const tail = previous.then(() => current);
  databaseTails.set(db, tail);

  await previous;
  try {
    return await operation();
  } finally {
    release();
    if (databaseTails.get(db) === tail) databaseTails.delete(db);
  }
}

/** Runs a transaction on the original SQLCipher-keyed connection, behind the write queue. */
export async function withSerializedTransaction<T>(db: SQLiteDatabase, operation: () => Promise<T>): Promise<T> {
  return withDatabaseLock(db, async () => {
    let result!: T;
    await db.withTransactionAsync(async () => {
      result = await operation();
    });
    return result;
  });
}
