import { DATABASE_SCHEMA_VERSION, INITIAL_SCHEMA, MIGRATIONS } from '../schema';

describe('database schema history', () => {
  it('has a contiguous migration path from the initial schema to the current version', () => {
    expect(DATABASE_SCHEMA_VERSION).toBe(10);
    for (let version = 1; version < DATABASE_SCHEMA_VERSION; version += 1) {
      expect(MIGRATIONS[version]).toBeTruthy();
    }
  });

  it('creates every feature table on a fresh install', () => {
    for (const table of [
      'cycles', 'period_days', 'daily_wellness', 'meal_entries', 'symptom_entries',
      'doctor_visit_notes', 'knowledge_entries', 'mood_checkins', 'app_settings', 'profile', 'journal_entries', 'sleep_logs', 'activity_logs', 'water_logs',
    ]) {
      expect(INITIAL_SCHEMA).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
    }
    expect(INITIAL_SCHEMA).toContain("VALUES ('schema_version', '10')");
  });

  it('updates metadata at each migration boundary and creates v6 tables', () => {
    expect(MIGRATIONS[2]).toContain("VALUES ('schema_version', '3')");
    expect(MIGRATIONS[3]).toContain("VALUES ('schema_version', '4')");
    expect(MIGRATIONS[4]).toContain("VALUES ('schema_version', '5')");
    expect(MIGRATIONS[5]).toContain("VALUES ('schema_version', '6')");
    expect(MIGRATIONS[6]).toContain("VALUES ('schema_version', '7')");
    expect(MIGRATIONS[6]).toContain('CREATE TABLE IF NOT EXISTS mood_checkins');
    for (const table of ['symptom_entries', 'doctor_visit_notes', 'knowledge_entries']) {
      expect(MIGRATIONS[5]).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
    }
  });
});
