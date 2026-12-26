import { DATABASE_SCHEMA_VERSION, INITIAL_SCHEMA, MIGRATIONS } from '../schema';
describe('database schema history', () => {
  it('has a contiguous migration path from the initial schema to the current version', () => {
    expect(DATABASE_SCHEMA_VERSION).toBe(5);
    for (let version = 1; version < DATABASE_SCHEMA_VERSION; version += 1) {
      expect(MIGRATIONS[version]).toBeTruthy();
    }
  });
  it('creates the same current feature tables on a fresh install', () => {
    for (const table of ['cycles', 'period_days', 'daily_wellness', 'meal_entries', 'app_settings', 'profile']) {
      expect(INITIAL_SCHEMA).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
    }
    expect(INITIAL_SCHEMA).toContain("VALUES ('schema_version', '5')");
  });
  it('updates schema metadata in every incremental migration', () => {
    expect(MIGRATIONS[2]).toContain("VALUES ('schema_version', '3')");
    expect(MIGRATIONS[3]).toContain("VALUES ('schema_version', '4')");
    expect(MIGRATIONS[4]).toContain("VALUES ('schema_version', '5')");
    expect(MIGRATIONS[4]).toContain('idx_cycles_single_active');
  });
});
