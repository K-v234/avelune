import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';
import { DATABASE_SCHEMA_VERSION, INITIAL_SCHEMA } from '@/database/schema';
import { toFileUri } from '@/lib/fileUri';
import { withDatabaseLock } from '@/database/transactions';

const EXPORT_ALIAS = 'avelune_export';
const RESTORE_ALIAS = 'avelune_restore';
const MAX_BACKUP_BYTES = 250 * 1024 * 1024;

const TABLE_COLUMNS = {
  app_meta: ['key', 'value'],
  profile: ['id', 'display_name', 'created_at'],
  app_settings: ['key', 'value', 'updated_at'],
  cycles: ['id', 'start_date', 'end_date', 'created_at', 'updated_at'],
  period_days: ['id', 'cycle_id', 'date', 'flow', 'created_at'],
  daily_wellness: ['date', 'mood', 'energy', 'stress', 'water_ml', 'sleep_minutes', 'activity_minutes', 'note', 'created_at', 'updated_at'],
  meal_entries: ['id', 'date', 'meal_type', 'description', 'created_at', 'updated_at', 'time'],
  symptom_entries: ['id', 'date', 'symptom', 'severity', 'note', 'created_at', 'updated_at', 'location', 'duration_minutes'],
  doctor_visit_notes: ['id', 'visit_date', 'clinician', 'reason', 'questions', 'notes', 'follow_up_date', 'created_at', 'updated_at'],
  knowledge_entries: ['id', 'category', 'title', 'content', 'created_at', 'updated_at'],
  mood_checkins: ['id', 'date', 'slot', 'mood', 'energy', 'stress', 'note', 'created_at', 'updated_at', 'intensity'],
  journal_entries: ['id', 'date', 'body', 'mood', 'tags', 'created_at', 'updated_at'],
  sleep_logs: ['date', 'start_time', 'end_time', 'quality', 'note'],
  activity_logs: ['id', 'date', 'type', 'minutes', 'intensity', 'note'],
  water_logs: ['id', 'date', 'amount_ml', 'created_at'],
  keepsakes: ['id', 'kind', 'title', 'body', 'date', 'done', 'created_at'],
} as const;

type BackupTable = keyof typeof TABLE_COLUMNS;
const RESTORE_ORDER: BackupTable[] = [
  'app_meta', 'profile', 'app_settings', 'cycles', 'period_days', 'daily_wellness', 'meal_entries', 'symptom_entries', 'doctor_visit_notes', 'knowledge_entries', 'mood_checkins', 'journal_entries', 'sleep_logs', 'activity_logs', 'water_logs', 'keepsakes',
];
const DELETE_ORDER: BackupTable[] = [
  'keepsakes', 'sleep_logs', 'activity_logs', 'water_logs', 'journal_entries', 'mood_checkins', 'symptom_entries', 'period_days', 'meal_entries', 'daily_wellness', 'doctor_visit_notes', 'knowledge_entries', 'cycles', 'profile', 'app_settings', 'app_meta',
];

/** Older backups are still accepted: newer tables and columns start empty. */
const OLDEST_RESTORABLE_VERSION = 7;
export function columnsForVersion(version: number): Partial<Record<BackupTable, readonly string[]>> {
  const result: Partial<Record<BackupTable, readonly string[]>> = { ...TABLE_COLUMNS };
  if (version < 11) delete result.keepsakes;
  if (version < 9) {
    delete result.sleep_logs; delete result.activity_logs; delete result.water_logs;
    result.meal_entries = TABLE_COLUMNS.meal_entries.slice(0, 6);
    result.mood_checkins = TABLE_COLUMNS.mood_checkins.slice(0, 9);
  }
  if (version < 8) {
    delete result.journal_entries;
    result.symptom_entries = TABLE_COLUMNS.symptom_entries.slice(0, 7);
  }
  return result;
}

let operationInProgress = false;

function sqlString(value: string): string {
  return "'" + value.replace(/'/g, "''") + "'";
}

export function assertIntegrityResults(results: readonly { integrity_check: string }[], context: string): void {
  if (results.length !== 1 || results[0].integrity_check !== 'ok') {
    throw new Error(`${context} failed SQLite integrity verification. Your current data has not been changed.`);
  }
}

export function assertNoForeignKeyViolations(
  violations: readonly { table: string; rowid: number | null; parent: string; fkid: number }[],
  context: string,
): void {
  if (violations.length) {
    const first = violations[0];
    throw new Error(`${context} contains a foreign-key violation in ${first.table}. Your current data has not been changed.`);
  }
}

function assertNativePlatform(): void {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
    throw new Error('Encrypted database backup is available in the Android and iOS app builds only.');
  }
}

export function validateBackupPassphrase(passphrase: string): void {
  if (typeof passphrase !== 'string' || passphrase.length < 12 || passphrase.length > 128) {
    throw new Error('Use a backup passphrase between 12 and 128 characters. Avelune never stores it.');
  }
  if (passphrase.includes('\u0000')) {
    throw new Error('The backup passphrase contains an unsupported character.');
  }
}

function nativePathFromUri(uri: string): string {
  if (uri.startsWith('file://')) return decodeURIComponent(uri.slice('file://'.length));
  if (uri.startsWith('/')) return decodeURIComponent(uri);
  throw new Error('The selected backup is not available as a local file. Choose it again from your device.');
}

function requireDatabaseFilePath(db: SQLiteDatabase): string {
  if (!db.databasePath || db.databasePath === ':memory:') {
    throw new Error('Avelune could not locate its persistent encrypted database.');
  }
  return db.databasePath.startsWith('file://')
    ? nativePathFromUri(db.databasePath)
    : db.databasePath;
}

async function assertSQLCipher(db: SQLiteDatabase): Promise<void> {
  const cipher = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
  if (!cipher?.cipher_version) {
    throw new Error('SQLCipher is not available. Install the Avelune native Android build before using encrypted backups.');
  }
}

async function validateAttachedBackup(db: SQLiteDatabase, alias: string): Promise<number> {
  const version = await db.getFirstAsync<{ user_version: number }>(`PRAGMA ${alias}.user_version`);
  const backupVersion = version?.user_version ?? 0;
  if (backupVersion < OLDEST_RESTORABLE_VERSION || backupVersion > DATABASE_SCHEMA_VERSION) {
    throw new Error(`This backup uses database version ${version?.user_version ?? 0}. Avelune expects version ${DATABASE_SCHEMA_VERSION}; update or create a compatible backup first.`);
  }

  const metadata = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM ${alias}.app_meta WHERE key = ?`,
    'schema_version',
  );
  if (metadata?.value !== String(backupVersion)) {
    throw new Error('The selected file is not a complete Avelune backup.');
  }

  const integrity = await db.getAllAsync<{ integrity_check: string }>(`PRAGMA ${alias}.integrity_check`);
  assertIntegrityResults(integrity, 'The selected backup');
  const foreignKeys = await db.getAllAsync<{ table: string; rowid: number | null; parent: string; fkid: number }>(`PRAGMA ${alias}.foreign_key_check`);
  assertNoForeignKeyViolations(foreignKeys, 'The selected backup');

  const actualTables = await db.getAllAsync<{ name: string }>(
    `SELECT name FROM ${alias}.sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name`,
  );
  const columnsByTable = columnsForVersion(backupVersion);
  const expectedNames = Object.keys(columnsByTable).sort();
  const actualNames = actualTables.map(row => row.name).sort();
  if (actualNames.length !== expectedNames.length || actualNames.some((name, index) => name !== expectedNames[index])) {
    throw new Error('The selected database does not have Avelune’s expected table structure.');
  }

  for (const table of Object.keys(columnsByTable) as BackupTable[]) {
    const columns = await db.getAllAsync<{ name: string }>(`PRAGMA ${alias}.table_info("${table}")`);
    const expected = columnsByTable[table]!;
    if (columns.length !== expected.length || columns.some((column, index) => column.name !== expected[index])) {
      throw new Error(`The backup has an incompatible ${table} table. Your current data has not been changed.`);
    }
  }
  return backupVersion;
}

async function attachBackup(db: SQLiteDatabase, path: string, passphrase: string, alias: string): Promise<void> {
  await db.execAsync(
    `ATTACH DATABASE ${sqlString(path)} AS ${alias} KEY ${sqlString(passphrase)};`,
  );
}

export async function createEncryptedBackup(db: SQLiteDatabase, passphrase: string): Promise<string> {
  assertNativePlatform();
  validateBackupPassphrase(passphrase);
  if (operationInProgress) throw new Error('Another backup or restore operation is already running.');
  operationInProgress = true;

  let outputUri: string | null = null;
  let attached = false;
  let succeeded = false;

  try {
    return await withDatabaseLock(db, async () => {
      try {
        const sourcePath = requireDatabaseFilePath(db);
        const randomBytes = await Crypto.getRandomBytesAsync(8);
        const random = Array.from(randomBytes).map(value => value.toString(16).padStart(2, '0')).join('');
        const outputPath = `${sourcePath}.backup-${Date.now()}-${random}.avlbackup`;
        outputUri = toFileUri(outputPath);
        await assertSQLCipher(db);
        const sourceIntegrity = await db.getAllAsync<{ integrity_check: string }>('PRAGMA integrity_check');
        assertIntegrityResults(sourceIntegrity, 'Avelune’s current database');

        await attachBackup(db, outputPath, passphrase, EXPORT_ALIAS);
        attached = true;
        await db.getFirstAsync(`SELECT sqlcipher_export('${EXPORT_ALIAS}') AS result`);
        await db.execAsync(`PRAGMA ${EXPORT_ALIAS}.user_version = ${DATABASE_SCHEMA_VERSION};`);
        await validateAttachedBackup(db, EXPORT_ALIAS);
        if (!outputUri) throw new Error('The encrypted backup output path was not created.');
        succeeded = true;
        return outputUri;
      } finally {
        if (attached) {
          try { await db.execAsync(`DETACH DATABASE ${EXPORT_ALIAS};`); } catch { /* Preserve the original export error. */ }
        }
        if (!succeeded && outputUri) {
          const file = new File(outputUri);
          if (file.exists) file.delete();
        }
      }
    });
  } finally {
    operationInProgress = false;
  }
}

export async function pickEncryptedBackup(): Promise<{ uri: string; name: string } | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets.length) return null;
  const asset = result.assets[0];
  if (!asset.name.toLowerCase().endsWith('.avlbackup')) {
    throw new Error('Choose an Avelune .avlbackup file. Other file types are not accepted.');
  }
  const file = new File(asset.uri);
  if (!file.exists) throw new Error('Avelune could not read the selected backup file.');
  const info = file.info();
  if (!info.size || info.size < 100 || info.size > MAX_BACKUP_BYTES) {
    throw new Error('The backup file is empty or exceeds the 250 MB import limit.');
  }
  return { uri: asset.uri, name: asset.name };
}

export async function restoreEncryptedBackup(
  db: SQLiteDatabase,
  backupUri: string,
  passphrase: string,
): Promise<void> {
  assertNativePlatform();
  validateBackupPassphrase(passphrase);
  if (operationInProgress) throw new Error('Another backup or restore operation is already running.');
  operationInProgress = true;

  try {
    await withDatabaseLock(db, async () => {
      let attached = false;
      try {
        await assertSQLCipher(db);
        const backupPath = nativePathFromUri(backupUri);
        const file = new File(backupUri);
        if (!file.exists) throw new Error('The selected backup file is no longer available.');
        const info = file.info();
        if (!info.size || info.size < 100 || info.size > MAX_BACKUP_BYTES) {
          throw new Error('The backup file is empty or exceeds the 250 MB import limit.');
        }

        await attachBackup(db, backupPath, passphrase, RESTORE_ALIAS);
        attached = true;
        const backupVersion = await validateAttachedBackup(db, RESTORE_ALIAS);
        const columnsByTable = columnsForVersion(backupVersion);

        // Keep restore on the already-keyed connection and block every app-owned write until detach.
        await db.withTransactionAsync(async () => {
          await db.execAsync('PRAGMA defer_foreign_keys = ON;');
          for (const table of DELETE_ORDER) {
            await db.execAsync(`DELETE FROM main."${table}";`);
          }
          for (const table of RESTORE_ORDER) {
            const columns = columnsByTable[table];
            if (!columns) continue;
            const list = columns.map(column => `"${column}"`).join(', ');
            await db.execAsync(`INSERT INTO main."${table}" (${list}) SELECT ${list} FROM ${RESTORE_ALIAS}."${table}";`);
          }
          // Backups before version 10 rated symptoms out of 5.
          if (backupVersion < 10) await db.execAsync('UPDATE main.symptom_entries SET severity = severity * 2;');
          await db.runAsync("UPDATE main.app_meta SET value = ? WHERE key = 'schema_version'", String(DATABASE_SCHEMA_VERSION));
          const restoredVersion = await db.getFirstAsync<{ value: string }>(
            "SELECT value FROM main.app_meta WHERE key = 'schema_version'",
          );
          if (restoredVersion?.value !== String(DATABASE_SCHEMA_VERSION)) {
            throw new Error('The restored database did not pass its final schema check.');
          }
          const restoredForeignKeys = await db.getAllAsync<{ table: string; rowid: number | null; parent: string; fkid: number }>('PRAGMA main.foreign_key_check;');
          assertNoForeignKeyViolations(restoredForeignKeys, 'Restored Avelune data');
          const restoredIntegrity = await db.getAllAsync<{ quick_check: string }>('PRAGMA main.quick_check;');
          if (restoredIntegrity.length !== 1 || restoredIntegrity[0].quick_check !== 'ok') {
            throw new Error('Restored Avelune data failed its database integrity check. The restore was rolled back.');
          }
        });
      } finally {
        if (attached) await db.execAsync(`DETACH DATABASE ${RESTORE_ALIAS};`);
      }
    });
  } finally {
    operationInProgress = false;
  }
}


/** Remove only app-private backup files beside the local database. Exported copies are user-owned. */
export async function deleteLocalEncryptedBackups(db: SQLiteDatabase): Promise<void> {
  if (!db.databasePath || db.databasePath === ':memory:') return;
  const databaseFile = new File(toFileUri(db.databasePath));
  const directory = databaseFile.parentDirectory;
  if (!directory.exists) return;
  for (const entry of directory.list()) {
    if (entry instanceof File && entry.name.toLowerCase().endsWith('.avlbackup')) {
      entry.delete();
    }
  }
}


/**
 * Verifies SQLCipher export and restore against an isolated temporary database.
 * It never reads, clears, or restores the user's live Avelune database.
 */
export async function verifyEncryptedBackupRoundTrip(): Promise<{ restoredTables: number }> {
  assertNativePlatform();
  if (operationInProgress) throw new Error('Another backup or restore operation is already running.');

  const randomBytes = await Crypto.getRandomBytesAsync(16);
  const random = Array.from(randomBytes).map(value => value.toString(16).padStart(2, '0')).join('');
  const databaseName = `avelune-self-test-${Date.now()}-${random}.db`;
  const generatedKeyBytes = await Crypto.getRandomBytesAsync(32);
  const generatedKey = Array.from(generatedKeyBytes).map(value => value.toString(16).padStart(2, '0')).join('');
  const backupPassphrase = Array.from(await Crypto.getRandomBytesAsync(24))
    .map(value => value.toString(16).padStart(2, '0')).join('');

  const SQLite = await import('expo-sqlite');
  let scratch: SQLiteDatabase | null = null;
  let scratchPath: string | null = null;
  let backupUri: string | null = null;

  try {
    scratch = await SQLite.openDatabaseAsync(databaseName);
    scratchPath = scratch.databasePath;
    if (!scratchPath) throw new Error('Could not create the temporary backup test database.');

    await scratch.execAsync(`PRAGMA key = "x'${generatedKey}'";`);
    await assertSQLCipher(scratch);
    await scratch.execAsync(INITIAL_SCHEMA);
    await scratch.execAsync(`PRAGMA user_version = ${DATABASE_SCHEMA_VERSION};`);

    const now = new Date().toISOString();
    await scratch.runAsync(
      'INSERT INTO profile (id, display_name, created_at) VALUES (1, ?, ?)',
      'Avelune backup self-test', now,
    );
    await scratch.runAsync(
      'INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)',
      'self_test', 'round-trip-ok', now,
    );
    const cycle = await scratch.runAsync(
      'INSERT INTO cycles (start_date, end_date, created_at, updated_at) VALUES (?, ?, ?, ?)',
      '2026-01-01', '2026-01-04', now, now,
    );
    await scratch.runAsync(
      'INSERT INTO period_days (cycle_id, date, flow, created_at) VALUES (?, ?, ?, ?)',
      cycle.lastInsertRowId, '2026-01-02', 'light', now,
    );
    await scratch.runAsync(
      'INSERT INTO daily_wellness (date, mood, energy, stress, water_ml, sleep_minutes, activity_minutes, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      '2026-01-02', 'good', 4, 2, 750, 480, 25, 'Self-test entry', now, now,
    );
    await scratch.runAsync(
      'INSERT INTO journal_entries (date, body, mood, tags, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      '2026-01-02', 'Self-test journal', 'good', 'test', now, now,
    );
    await scratch.runAsync('INSERT INTO sleep_logs (date, start_time, end_time) VALUES (?, ?, ?)', '2026-01-02', '22:00', '06:00');
    await scratch.runAsync('INSERT INTO activity_logs (date, type, minutes, intensity) VALUES (?, ?, ?, ?)', '2026-01-02', 'Walk', 25, 'gentle');
    await scratch.runAsync('INSERT INTO keepsakes (kind, title, created_at) VALUES (?, ?, ?)', 'wish', 'Self-test wish', now);
    await scratch.runAsync('INSERT INTO water_logs (date, amount_ml, created_at) VALUES (?, ?, ?)', '2026-01-02', 250, now);
    await scratch.runAsync(
      'INSERT INTO meal_entries (date, meal_type, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      '2026-01-02', 'breakfast', 'Self-test breakfast', now, now,
    );
    await scratch.runAsync(
      'INSERT INTO symptom_entries (date, symptom, severity, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      '2026-01-02', 'cramps', 2, 'Self-test symptom', now, now,
    );
    await scratch.runAsync(
      'INSERT INTO doctor_visit_notes (visit_date, clinician, reason, questions, notes, follow_up_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      '2026-01-03', 'Self-test clinician', 'Self-test reason', 'Self-test question', 'Self-test notes', '2026-02-03', now, now,
    );
    await scratch.runAsync(
      'INSERT INTO knowledge_entries (category, title, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      'body', 'Self-test note', 'Self-test private library entry', now, now,
    );
    await scratch.runAsync(
      'INSERT INTO mood_checkins (date, slot, mood, energy, stress, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      '2026-01-02', 'morning', 'good', 4, 2, 'Self-test check-in', now, now,
    );

    backupUri = await createEncryptedBackup(scratch, backupPassphrase);

    // Remove all user tables, then place a sentinel row to prove a wrong key cannot replace data.
    await scratch.withTransactionAsync(async () => {
      for (const table of DELETE_ORDER) {
        await scratch!.execAsync(`DELETE FROM main."${table}";`);
      }
      await scratch!.runAsync(
        'INSERT INTO profile (id, display_name, created_at) VALUES (1, ?, ?)',
        'Must survive a wrong passphrase', now,
      );
    });

    let wrongPassphraseRejected = false;
    try {
      await restoreEncryptedBackup(scratch, backupUri, backupPassphrase + '-wrong');
    } catch {
      wrongPassphraseRejected = true;
    }
    if (!wrongPassphraseRejected) {
      throw new Error('The encrypted backup accepted an incorrect passphrase.');
    }
    const sentinel = await scratch.getFirstAsync<{ display_name: string }>(
      'SELECT display_name FROM profile WHERE id = 1',
    );
    if (sentinel?.display_name !== 'Must survive a wrong passphrase') {
      throw new Error('The failed restore changed existing data. Do not use this backup implementation.');
    }

    await restoreEncryptedBackup(scratch, backupUri, backupPassphrase);

    const restoredProfile = await scratch.getFirstAsync<{ display_name: string }>(
      'SELECT display_name FROM profile WHERE id = 1',
    );
    if (restoredProfile?.display_name !== 'Avelune backup self-test') {
      throw new Error('The encrypted restore did not restore the original profile.');
    }

    for (const table of RESTORE_ORDER.filter(name => name !== 'app_meta' && name !== 'app_settings')) {
      const row = await scratch.getFirstAsync<{ count: number }>(
        `SELECT COUNT(*) AS count FROM main."${table}"`,
      );
      if (row?.count !== 1) {
        throw new Error(`The encrypted restore did not restore the expected ${table} row.`);
      }
    }
    const setting = await scratch.getFirstAsync<{ value: string }>(
      "SELECT value FROM app_settings WHERE key = 'self_test'",
    );
    if (setting?.value !== 'round-trip-ok') {
      throw new Error('The encrypted restore did not restore app settings.');
    }

    return { restoredTables: RESTORE_ORDER.length };
  } finally {
    if (scratch) {
      try { await scratch.closeAsync(); } catch { /* Continue cleanup of temporary files. */ }
    }
    if (backupUri) {
      const backupFile = new File(backupUri);
      if (backupFile.exists) backupFile.delete();
    }
    if (scratchPath) {
      for (const suffix of ['', '-wal', '-shm']) {
        const file = new File(toFileUri(scratchPath + suffix));
        if (file.exists) file.delete();
      }
    }
  }
}

/** Removes backup copies the file picker or report export left in the app cache. */
export function deleteCachedPrivateFiles(directory: Directory = Paths.cache): void {
  if (!directory.exists) return;
  for (const entry of directory.list()) {
    if (entry instanceof Directory) deleteCachedPrivateFiles(entry);
    else if (/\.avlbackup$|^avelune-report.*\.txt$/i.test(entry.name)) entry.delete();
  }
}
