export const DATABASE_SCHEMA_VERSION = 11;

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
    updated_at TEXT NOT NULL,
    time TEXT CHECK (time IS NULL OR length(time) = 5)
  );
  CREATE INDEX IF NOT EXISTS idx_meal_entries_date ON meal_entries(date, id);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_cycles_single_active ON cycles((1)) WHERE end_date IS NULL;
  CREATE TABLE IF NOT EXISTS symptom_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    symptom TEXT NOT NULL CHECK (symptom IN ('cramps', 'headache', 'bloating', 'breast_tenderness', 'fatigue', 'back_pain', 'nausea', 'acne', 'cravings', 'mood_changes', 'hair_fall', 'dry_skin', 'other')),
    severity INTEGER NOT NULL CHECK (severity BETWEEN 1 AND 10),
    note TEXT CHECK (note IS NULL OR length(note) <= 500),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    location TEXT CHECK (location IS NULL OR length(location) <= 40),
    duration_minutes INTEGER CHECK (duration_minutes IS NULL OR duration_minutes BETWEEN 1 AND 1440),
    UNIQUE(date, symptom)
  );
  CREATE INDEX IF NOT EXISTS idx_symptom_entries_date ON symptom_entries(date, id);
  CREATE TABLE IF NOT EXISTS doctor_visit_notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    visit_date TEXT NOT NULL,
    clinician TEXT CHECK (clinician IS NULL OR length(clinician) <= 120),
    reason TEXT CHECK (reason IS NULL OR length(reason) <= 500),
    questions TEXT CHECK (questions IS NULL OR length(questions) <= 2000),
    notes TEXT CHECK (notes IS NULL OR length(notes) <= 4000),
    follow_up_date TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_doctor_visit_date ON doctor_visit_notes(visit_date DESC, id DESC);
  CREATE TABLE IF NOT EXISTS knowledge_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL CHECK (category IN ('body', 'cycle', 'wellness', 'questions', 'other')),
    title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 100),
    content TEXT NOT NULL CHECK (length(trim(content)) BETWEEN 1 AND 4000),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_knowledge_entries_updated ON knowledge_entries(updated_at DESC, id DESC);
  CREATE TABLE IF NOT EXISTS mood_checkins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    slot TEXT NOT NULL CHECK (slot IN ('morning', 'afternoon', 'evening', 'night')),
    mood TEXT NOT NULL CHECK (mood IN ('great', 'good', 'okay', 'low', 'difficult')),
    energy INTEGER CHECK (energy IS NULL OR energy BETWEEN 1 AND 5),
    stress INTEGER CHECK (stress IS NULL OR stress BETWEEN 1 AND 5),
    note TEXT CHECK (note IS NULL OR length(note) <= 500),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    intensity INTEGER CHECK (intensity IS NULL OR intensity BETWEEN 1 AND 5),
    UNIQUE(date, slot)
  );
  CREATE INDEX IF NOT EXISTS idx_mood_checkins_date_slot ON mood_checkins(date, slot);
  CREATE TABLE IF NOT EXISTS journal_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    body TEXT NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 4000),
    mood TEXT CHECK (mood IS NULL OR mood IN ('great', 'good', 'okay', 'low', 'difficult')),
    tags TEXT NOT NULL DEFAULT '' CHECK (length(tags) <= 200),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_journal_entries_date ON journal_entries(date, id);
  CREATE TABLE IF NOT EXISTS sleep_logs (
    date TEXT PRIMARY KEY NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    quality INTEGER CHECK (quality IS NULL OR quality BETWEEN 1 AND 5),
    note TEXT CHECK (note IS NULL OR length(note) <= 500)
  );
  CREATE TABLE IF NOT EXISTS activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    type TEXT NOT NULL CHECK (length(trim(type)) BETWEEN 1 AND 60),
    minutes INTEGER NOT NULL CHECK (minutes BETWEEN 1 AND 1440),
    intensity TEXT NOT NULL CHECK (intensity IN ('gentle', 'moderate', 'vigorous')),
    note TEXT CHECK (note IS NULL OR length(note) <= 500)
  );
  CREATE TABLE IF NOT EXISTS water_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    amount_ml INTEGER NOT NULL CHECK (amount_ml BETWEEN 1 AND 3000),
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS keepsakes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL CHECK (kind IN ('letter', 'wish', 'bag', 'special', 'medicine', 'relief')),
      title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
      body TEXT CHECK (body IS NULL OR length(body) <= 2000),
      date TEXT,
      done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
      created_at TEXT NOT NULL
    );
    INSERT INTO app_meta (key, value) VALUES ('schema_version', '11')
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
    CREATE UNIQUE INDEX IF NOT EXISTS idx_cycles_single_active ON cycles((1)) WHERE end_date IS NULL;
    INSERT INTO app_meta (key, value) VALUES ('schema_version', '5')
      ON CONFLICT(key) DO UPDATE SET value = excluded.value;
  `,
  5: `
    CREATE TABLE IF NOT EXISTS symptom_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      symptom TEXT NOT NULL CHECK (symptom IN ('cramps', 'headache', 'bloating', 'breast_tenderness', 'fatigue', 'back_pain', 'nausea', 'acne', 'cravings', 'mood_changes', 'other')),
      severity INTEGER NOT NULL CHECK (severity BETWEEN 1 AND 5),
      note TEXT CHECK (note IS NULL OR length(note) <= 500),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(date, symptom)
    );
    CREATE INDEX IF NOT EXISTS idx_symptom_entries_date ON symptom_entries(date, id);
    CREATE TABLE IF NOT EXISTS doctor_visit_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visit_date TEXT NOT NULL,
      clinician TEXT CHECK (clinician IS NULL OR length(clinician) <= 120),
      reason TEXT CHECK (reason IS NULL OR length(reason) <= 500),
      questions TEXT CHECK (questions IS NULL OR length(questions) <= 2000),
      notes TEXT CHECK (notes IS NULL OR length(notes) <= 4000),
      follow_up_date TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_doctor_visit_date ON doctor_visit_notes(visit_date DESC, id DESC);
    CREATE TABLE IF NOT EXISTS knowledge_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL CHECK (category IN ('body', 'cycle', 'wellness', 'questions', 'other')),
      title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 100),
      content TEXT NOT NULL CHECK (length(trim(content)) BETWEEN 1 AND 4000),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_knowledge_entries_updated ON knowledge_entries(updated_at DESC, id DESC);
    INSERT INTO app_meta (key, value) VALUES ('schema_version', '6')
      ON CONFLICT(key) DO UPDATE SET value = excluded.value;
  `,
  6: `
    CREATE TABLE IF NOT EXISTS mood_checkins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      slot TEXT NOT NULL CHECK (slot IN ('morning', 'afternoon', 'evening', 'night')),
      mood TEXT NOT NULL CHECK (mood IN ('great', 'good', 'okay', 'low', 'difficult')),
      energy INTEGER CHECK (energy IS NULL OR energy BETWEEN 1 AND 5),
      stress INTEGER CHECK (stress IS NULL OR stress BETWEEN 1 AND 5),
      note TEXT CHECK (note IS NULL OR length(note) <= 500),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(date, slot)
    );
    CREATE INDEX IF NOT EXISTS idx_mood_checkins_date_slot ON mood_checkins(date, slot);
    INSERT INTO app_meta (key, value) VALUES ('schema_version', '7')
      ON CONFLICT(key) DO UPDATE SET value = excluded.value;
  `,
  7: `
    CREATE TABLE IF NOT EXISTS journal_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      body TEXT NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 4000),
      mood TEXT CHECK (mood IS NULL OR mood IN ('great', 'good', 'okay', 'low', 'difficult')),
      tags TEXT NOT NULL DEFAULT '' CHECK (length(tags) <= 200),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_journal_entries_date ON journal_entries(date, id);
    ALTER TABLE symptom_entries ADD COLUMN location TEXT CHECK (location IS NULL OR length(location) <= 40);
    ALTER TABLE symptom_entries ADD COLUMN duration_minutes INTEGER CHECK (duration_minutes IS NULL OR duration_minutes BETWEEN 1 AND 1440);
    INSERT INTO app_meta (key, value) VALUES ('schema_version', '8')
      ON CONFLICT(key) DO UPDATE SET value = excluded.value;
  `,
  8: `
    CREATE TABLE IF NOT EXISTS sleep_logs (
      date TEXT PRIMARY KEY NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      quality INTEGER CHECK (quality IS NULL OR quality BETWEEN 1 AND 5),
      note TEXT CHECK (note IS NULL OR length(note) <= 500)
    );
    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      type TEXT NOT NULL CHECK (length(trim(type)) BETWEEN 1 AND 60),
      minutes INTEGER NOT NULL CHECK (minutes BETWEEN 1 AND 1440),
      intensity TEXT NOT NULL CHECK (intensity IN ('gentle', 'moderate', 'vigorous')),
      note TEXT CHECK (note IS NULL OR length(note) <= 500)
    );
    CREATE TABLE IF NOT EXISTS water_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      amount_ml INTEGER NOT NULL CHECK (amount_ml BETWEEN 1 AND 3000),
      created_at TEXT NOT NULL
    );
    ALTER TABLE mood_checkins ADD COLUMN intensity INTEGER CHECK (intensity IS NULL OR intensity BETWEEN 1 AND 5);
    ALTER TABLE meal_entries ADD COLUMN time TEXT CHECK (time IS NULL OR length(time) = 5);
    INSERT INTO app_meta (key, value) VALUES ('schema_version', '9')
      ON CONFLICT(key) DO UPDATE SET value = excluded.value;
  `,
  9: `
    CREATE TABLE symptom_entries_new (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    symptom TEXT NOT NULL CHECK (symptom IN ('cramps', 'headache', 'bloating', 'breast_tenderness', 'fatigue', 'back_pain', 'nausea', 'acne', 'cravings', 'mood_changes', 'other')),
    severity INTEGER NOT NULL CHECK (severity BETWEEN 1 AND 10),
    note TEXT CHECK (note IS NULL OR length(note) <= 500),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    location TEXT CHECK (location IS NULL OR length(location) <= 40),
    duration_minutes INTEGER CHECK (duration_minutes IS NULL OR duration_minutes BETWEEN 1 AND 1440),
    UNIQUE(date, symptom)
  );
    INSERT INTO symptom_entries_new (id, date, symptom, severity, note, created_at, updated_at, location, duration_minutes)
      SELECT id, date, symptom, severity * 2, note, created_at, updated_at, location, duration_minutes FROM symptom_entries;
    DROP TABLE symptom_entries;
    ALTER TABLE symptom_entries_new RENAME TO symptom_entries;
    CREATE INDEX IF NOT EXISTS idx_symptom_entries_date ON symptom_entries(date, id);
    INSERT INTO app_meta (key, value) VALUES ('schema_version', '10')
      ON CONFLICT(key) DO UPDATE SET value = excluded.value;
  `,
  10: `
    CREATE TABLE IF NOT EXISTS keepsakes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL CHECK (kind IN ('letter', 'wish', 'bag', 'special', 'medicine', 'relief')),
      title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
      body TEXT CHECK (body IS NULL OR length(body) <= 2000),
      date TEXT,
      done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
      created_at TEXT NOT NULL
    );
    DELETE FROM app_settings WHERE key IN ('assistant_history', 'assistant_access');
    CREATE TABLE symptom_entries_new (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    symptom TEXT NOT NULL CHECK (symptom IN ('cramps', 'headache', 'bloating', 'breast_tenderness', 'fatigue', 'back_pain', 'nausea', 'acne', 'cravings', 'mood_changes', 'hair_fall', 'dry_skin', 'other')),
    severity INTEGER NOT NULL CHECK (severity BETWEEN 1 AND 10),
    note TEXT CHECK (note IS NULL OR length(note) <= 500),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    location TEXT CHECK (location IS NULL OR length(location) <= 40),
    duration_minutes INTEGER CHECK (duration_minutes IS NULL OR duration_minutes BETWEEN 1 AND 1440),
    UNIQUE(date, symptom)
  );
    INSERT INTO symptom_entries_new (id, date, symptom, severity, note, created_at, updated_at, location, duration_minutes)
      SELECT id, date, symptom, severity, note, created_at, updated_at, location, duration_minutes FROM symptom_entries;
    DROP TABLE symptom_entries;
    ALTER TABLE symptom_entries_new RENAME TO symptom_entries;
    CREATE INDEX IF NOT EXISTS idx_symptom_entries_date ON symptom_entries(date, id);
    INSERT INTO app_meta (key, value) VALUES ('schema_version', '11')
      ON CONFLICT(key) DO UPDATE SET value = excluded.value;
  `,
};

