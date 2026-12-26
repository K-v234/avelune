export const DATABASE_SCHEMA_VERSION = 1;

export const INITIAL_SCHEMA = `
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS profile (id INTEGER PRIMARY KEY CHECK (id = 1), display_name TEXT, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL);
  INSERT INTO app_meta (key, value) VALUES ('schema_version', '1') ON CONFLICT(key) DO NOTHING;
`;
