export const DATABASE_SCHEMA_VERSION = 2;

export const INITIAL_SCHEMA = `
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS profile (id INTEGER PRIMARY KEY CHECK (id = 1), display_name TEXT, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS cycles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    start_date TEXT NOT NULL UNIQUE,
    end_date TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK (end_date IS NULL OR end_date >= start_date)
  );
  CREATE TABLE IF NOT EXISTS period_days (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cycle_id INTEGER NOT NULL REFERENCES cycles(id) ON DELETE CASCADE,
    date TEXT NOT NULL UNIQUE,
    flow TEXT NOT NULL CHECK (flow IN ('spotting', 'light', 'medium', 'heavy')),
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_cycles_start_date ON cycles(start_date);
  CREATE INDEX IF NOT EXISTS idx_period_days_cycle_date ON period_days(cycle_id, date);
  INSERT INTO app_meta (key, value) VALUES ('schema_version', '2')
    ON CONFLICT(key) DO UPDATE SET value = excluded.value;
`;

export const MIGRATIONS: Record<number, string> = {
  1: `
    CREATE TABLE IF NOT EXISTS cycles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      start_date TEXT NOT NULL UNIQUE,
      end_date TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK (end_date IS NULL OR end_date >= start_date)
    );
    CREATE TABLE IF NOT EXISTS period_days (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cycle_id INTEGER NOT NULL REFERENCES cycles(id) ON DELETE CASCADE,
      date TEXT NOT NULL UNIQUE,
      flow TEXT NOT NULL CHECK (flow IN ('spotting', 'light', 'medium', 'heavy')),
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_cycles_start_date ON cycles(start_date);
    CREATE INDEX IF NOT EXISTS idx_period_days_cycle_date ON period_days(cycle_id, date);
  `,
};
