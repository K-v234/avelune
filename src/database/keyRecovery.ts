/** Prevents replacing a lost SQLCipher key over an existing encrypted database. */
export function assertSafeToCreateDatabaseKey(databaseFileExists: boolean, databaseFileSize: number): void {
  if (databaseFileExists && databaseFileSize > 0) {
    throw new Error('Avelune’s encryption key is missing for an existing database. The app will not generate a replacement key or overwrite your journal. Restore the original device key or recover from an encrypted backup.');
  }
}
