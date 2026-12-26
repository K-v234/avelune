import { Platform } from 'react-native';
import { File } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';
import { DATABASE_SCHEMA_VERSION } from '@/database/schema';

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
  meal_entries: ['id', 'date', 'meal_type', 'description', 'created_at', 'updated_at'],
  symptom_entries: ['id', 'date', 'symptom', 'severity', 'note', 'created_at', 'updated_at'],
  doctor_visit_notes: ['id', 'visit_date', 'clinician', 'reason', 'questions', 'notes', 'follow_up_date', 'created_at', 'updated_at'],
  knowledge_entries: ['id', 'category', 'title', 'content', 'created_at', 'updated_at'],
} as const;

type BackupTable = keyof typeof TABLE_COLUMNS;
const RESTORE_ORDER: BackupTable[] = [
  'app_meta', 'profile', 'app_settings', 'cycles', 'period_days', 'daily_wellness', 'meal_entries', 'symptom_entries', 'doctor_visit_notes', 'knowledge_entries',
];
const DELETE_ORDER: BackupTable[] = [
  'symptom_entries', 'period_days', 'meal_entries', 'daily_wellness', 'doctor_visit_notes', 'knowledge_entries', 'cycles', 'profile', 'app_settings', 'app_meta',
];

let operationInProgress = false;

function sqlString(value: string): string {
  return "'" + value.replace(/'/g, "''") + "'";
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

function fileUriFromNativePath(path: string): string {
  const encoded = path.split('/').map(part => encodeURIComponent(part)).join('/');
  return 'file://' + encoded;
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

async function validateAttachedBackup(db: SQLiteDatabase, alias: string): Promise<void> {
  const version = await db.getFirstAsync<{ user_version: number }>(`PRAGMA ${alias}.user_version`);
  if (version?.user_version !== DATABASE_SCHEMA_VERSION) {
    throw new Error(`This backup uses database version ${version?.user_version ?? 0}. Avelune expects version ${DATABASE_SCHEMA_VERSION}; update or create a compatible backup first.`);
  }

  const metadata = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM ${alias}.app_meta WHERE key = ?`,
    'schema_version',
  );
  if (metadata?.value !== String(DATABASE_SCHEMA_VERSION)) {
    throw new Error('The selected file is not a complete Avelune backup.');
  }

  const integrity = await db.getAllAsync<{ integrity_check: string }>(`PRAGMA ${alias}.integrity_check`);
  if (integrity.length !== 1 || integrity[0].integrity_check !== 'ok') {
    throw new Error('The backup failed SQLite integrity verification. Your current data has not been changed.');
  }

  const actualTables = await db.getAllAsync<{ name: string }>(
    `SELECT name FROM ${alias}.sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name`,
  );
  const expectedNames = Object.keys(TABLE_COLUMNS).sort();
  const actualNames = actualTables.map(row => row.name).sort();
  if (actualNames.length !== expectedNames.length || actualNames.some((name, index) => name !== expectedNames[index])) {
    throw new Error('The selected database does not have Avelune’s expected table structure.');
  }

  for (const table of Object.keys(TABLE_COLUMNS) as BackupTable[]) {
    const columns = await db.getAllAsync<{ name: string }>(`PRAGMA ${alias}.table_info("${table}")`);
    const expected = TABLE_COLUMNS[table];
    if (columns.length !== expected.length || columns.some((column, index) => column.name !== expected[index])) {
      throw new Error(`The backup has an incompatible ${table} table. Your current data has not been changed.`);
    }
  }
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
    const sourcePath = requireDatabaseFilePath(db);
    const randomBytes = await Crypto.getRandomBytesAsync(8);
    const random = Array.from(randomBytes).map(value => value.toString(16).padStart(2, '0')).join('');
    const outputPath = `${sourcePath}.backup-${Date.now()}-${random}.avlbackup`;
    outputUri = fileUriFromNativePath(outputPath);
    await assertSQLCipher(db);
    const sourceIntegrity = await db.getAllAsync<{ integrity_check: string }>('PRAGMA integrity_check');
    if (sourceIntegrity.length !== 1 || sourceIntegrity[0].integrity_check !== 'ok') {
      throw new Error('Avelune’s current database did not pass integrity verification. No backup was created.');
    }

    await attachBackup(db, outputPath, passphrase, EXPORT_ALIAS);
    attached = true;
    await db.getFirstAsync(`SELECT sqlcipher_export('${EXPORT_ALIAS}') AS result`);
    await db.execAsync(`PRAGMA ${EXPORT_ALIAS}.user_version = ${DATABASE_SCHEMA_VERSION};`);
    await validateAttachedBackup(db, EXPORT_ALIAS);
    succeeded = true;
    return outputUri;
  } finally {
    if (attached) {
      try { await db.execAsync(`DETACH DATABASE ${EXPORT_ALIAS};`); } catch { /* Preserve the original export error. */ }
    }
    if (!succeeded) {
      if (outputUri) {
        const file = new File(outputUri);
        if (file.exists) file.delete();
      }
    }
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
    await validateAttachedBackup(db, RESTORE_ALIAS);

    // Only rows are replaced. The app's current schema, indexes, and encryption key remain intact.
    await db.withTransactionAsync(async () => {
      await db.execAsync('PRAGMA defer_foreign_keys = ON;');
      for (const table of DELETE_ORDER) {
        await db.execAsync(`DELETE FROM main."${table}";`);
      }
      for (const table of RESTORE_ORDER) {
        await db.execAsync(`INSERT INTO main."${table}" SELECT * FROM ${RESTORE_ALIAS}."${table}";`);
      }
      const restoredVersion = await db.getFirstAsync<{ value: string }>(
        "SELECT value FROM main.app_meta WHERE key = 'schema_version'",
      );
      if (restoredVersion?.value !== String(DATABASE_SCHEMA_VERSION)) {
        throw new Error('The restored database did not pass its final schema check.');
      }
    });
  } finally {
    try {
      if (attached) await db.execAsync(`DETACH DATABASE ${RESTORE_ALIAS};`);
    } finally {
      operationInProgress = false;
    }
  }
}


/** Remove only app-private backup files beside the local database. Exported copies are user-owned. */
export async function deleteLocalEncryptedBackups(db: SQLiteDatabase): Promise<void> {
  if (!db.databasePath || db.databasePath === ':memory:') return;
  const databaseFile = new File(db.databasePath);
  const directory = databaseFile.parentDirectory;
  if (!directory.exists) return;
  for (const entry of directory.list()) {
    if (entry instanceof File && entry.name.toLowerCase().endsWith('.avlbackup')) {
      entry.delete();
    }
  }
}
