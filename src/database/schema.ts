export const DATABASE_SCHEMA_VERSION = 5;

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
  CREATE TABLE IF NOT EXISTS daily_wellness (
    date TEXT PRIMARY KEY NOT NULL,
    mood TEXT,
    energy INTEGER,
    stress INTEGER,
    water_ml INTEGER NOT NULL DEFAULT 0,
    sleep_minutes INTEGER,
    activity_minutes INTEGER,
    note TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK (mood IS NULL OR mood IN ('great', 'good', 'okay', 'low', 'difficult')),
    CHECK (energy IS NULL OR energy BETWEEN 1 AND 5),
    CHECK (stress IS NULL OR stress BETWEEN 1 AND 5),
    CHECK (water_ml BETWEEN 0 AND 10000),
    CHECK (sleep_minutes IS NULL OR sleep_minutes BETWEEN 0 AND 1440),
    CHECK (activity_minutes IS NULL OR activity_minutes BETWEEN 0 AND 1440)
  );
  CREATE INDEX IF NOT EXISTS idx_cycles_start_date ON cycles(start_date);
  CREATE INDEX IF NOT EXISTS idx_period_days_cycle_date ON period_days(cycle_id, date);
  CREATE INDEX IF NOT EXISTS idx_daily_wellness_date ON daily_wellness(date);
  CREATE TABLE IF NOT EXISTS meal_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
    description TEXT NOT NULL CHECK (length(trim(description)) BETWEEN 1 AND 240),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_meal_entries_date ON meal_entries(date, id);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_cycles_single_active ON cycles(end_date) WHERE end_date IS NULL;

  INSERT INTO app_meta (key, value) VALUES ('schema_version', '5')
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
  2: `
    CREATE TABLE IF NOT EXISTS daily_wellness (
      date TEXT PRIMARY KEY NOT NULL,
      mood TEXT,
      energy INTEGER,
      stress INTEGER,
      water_ml INTEGER NOT NULL DEFAULT 0,
      sleep_minutes INTEGER,
      activity_minutes INTEGER,
      note TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK (mood IS NULL OR mood IN ('great', 'good', 'okay', 'low', 'difficult')),
      CHECK (energy IS NULL OR energy BETWEEN 1 AND 5),
      CHECK (stress IS NULL OR stress BETWEEN 1 AND 5),
      CHECK (water_ml BETWEEN 0 AND 10000),
      CHECK (sleep_minutes IS NULL OR sleep_minutes BETWEEN 0 AND 1440),
      CHECK (activity_minutes IS NULL OR activity_minutes BETWEEN 0 AND 1440)
    );
    CREATE INDEX IF NOT EXISTS idx_daily_wellness_date ON daily_wellness(date);
    INSERT INTO app_meta (key, value) VALUES ('schema_version', '3')
      ON CONFLICT(key) DO UPDATE SET value = excluded.value;
  `,
  3: `
    CREATE TABLE IF NOT EXISTS meal_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
      description TEXT NOT NULL CHECK (length(trim(description)) BETWEEN 1 AND 240),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_meal_entries_date ON meal_entries(date, id);
    INSERT INTO app_meta (key, value) VALUES ('schema_version', '4')
      ON CONFLICT(key) DO UPDATE SET value = excluded.value;
  `,
  4: `
    CREATE UNIQUE INDEX IF NOT EXISTS idx_cycles_single_active ON cycles(end_date) WHERE end_date IS NULL;
    INSERT INTO app_meta (key, value) VALUES ('schema_version', '5')
      ON CONFLICT(key) DO UPDATE SET value = excluded.value;
  `,
};
