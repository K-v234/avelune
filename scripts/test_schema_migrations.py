#!/usr/bin/env python3
"""Execute the application's actual SQLite schema and every supported upgrade."""
from pathlib import Path
import re
import sqlite3
import unittest

SOURCE = (Path(__file__).resolve().parents[1] / "src/database/schema.ts").read_text(encoding="utf-8")
INITIAL_SCHEMA = re.search(r"export const INITIAL_SCHEMA = `([\s\S]*?)`;", SOURCE).group(1)
MIGRATIONS = {int(v): sql for v, sql in re.findall(r"^\s*(\d+): `([\s\S]*?)`,?\s*$", SOURCE, re.MULTILINE)}
CURRENT_VERSION = int(re.search(r"export const DATABASE_SCHEMA_VERSION = (\d+);", SOURCE).group(1))


class SchemaMigrationTests(unittest.TestCase):
    def connect(self):
        db = sqlite3.connect(":memory:")
        db.execute("PRAGMA foreign_keys = ON")
        return db

    def build_version(self, version):
        db = self.connect()
        db.executescript("""
            CREATE TABLE app_meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
            CREATE TABLE profile (id INTEGER PRIMARY KEY CHECK (id = 1), display_name TEXT, created_at TEXT NOT NULL);
            CREATE TABLE app_settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL);
        """)
        db.execute("INSERT INTO app_meta (key, value) VALUES ('schema_version', '1')")
        db.execute("INSERT INTO profile (id, display_name, created_at) VALUES (1, 'Existing profile', 't')")
        db.execute("INSERT INTO app_settings (key, value, updated_at) VALUES ('existing', 'keep-me', 't')")
        for old_version in range(1, version):
            db.executescript(MIGRATIONS[old_version])
            db.execute(f"PRAGMA user_version = {old_version + 1}")
        if version >= 2:
            db.execute("INSERT INTO cycles (start_date, end_date, created_at, updated_at) VALUES ('2026-01-01', '2026-01-04', 't', 't')")
            db.execute("INSERT INTO period_days (cycle_id, date, flow, created_at) VALUES (1, '2026-01-01', 'medium', 't')")
        if version >= 3:
            db.execute("INSERT INTO daily_wellness (date, water_ml, created_at, updated_at) VALUES ('2026-01-02', 500, 't', 't')")
        if version >= 4:
            db.execute("INSERT INTO meal_entries (date, meal_type, description, created_at, updated_at) VALUES ('2026-01-02', 'breakfast', 'Oats', 't', 't')")
        if version >= 6:
            db.execute("INSERT INTO symptom_entries (date, symptom, severity, created_at, updated_at) VALUES ('2026-01-02', 'cramps', 3, 't', 't')")
            db.execute("INSERT INTO doctor_visit_notes (visit_date, reason, created_at, updated_at) VALUES ('2026-01-03', 'Existing visit', 't', 't')")
            db.execute("INSERT INTO knowledge_entries (category, title, content, created_at, updated_at) VALUES ('body', 'Existing note', 'Keep this note', 't', 't')")
        if version >= 7:
            db.execute("INSERT INTO mood_checkins (date, slot, mood, created_at, updated_at) VALUES ('2026-01-02', 'morning', 'good', 't', 't')")
        db.execute("INSERT INTO app_meta (key, value) VALUES ('schema_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (str(version),))
        db.execute(f"PRAGMA user_version = {version}")
        return db

    def upgrade(self, db, starting_version):
        for old_version in range(starting_version, CURRENT_VERSION):
            self.assertIn(old_version, MIGRATIONS)
            db.executescript(MIGRATIONS[old_version])
            db.execute(f"PRAGMA user_version = {old_version + 1}")
        return db

    def test_migration_chain_is_complete(self):
        self.assertEqual(sorted(MIGRATIONS), list(range(1, CURRENT_VERSION)))

    def test_fresh_install_creates_all_tables_and_metadata(self):
        db = self.connect()
        db.executescript(INITIAL_SCHEMA)
        tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        expected = {"app_meta", "profile", "app_settings", "cycles", "period_days", "daily_wellness", "meal_entries", "symptom_entries", "doctor_visit_notes", "knowledge_entries", "mood_checkins", "journal_entries", "sleep_logs", "activity_logs", "water_logs"}
        self.assertTrue(expected.issubset(tables))
        self.assertEqual(db.execute("SELECT value FROM app_meta WHERE key='schema_version'").fetchone()[0], str(CURRENT_VERSION))
        self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")

    def test_every_supported_upgrade_preserves_existing_data(self):
        for starting_version in range(1, CURRENT_VERSION):
            with self.subTest(starting_version=starting_version):
                db = self.upgrade(self.build_version(starting_version), starting_version)
                self.assertEqual(db.execute("SELECT display_name FROM profile WHERE id=1").fetchone()[0], "Existing profile")
                self.assertEqual(db.execute("SELECT value FROM app_settings WHERE key='existing'").fetchone()[0], "keep-me")
                if starting_version >= 2:
                    self.assertEqual(db.execute("SELECT COUNT(*) FROM cycles").fetchone()[0], 1)
                    self.assertEqual(db.execute("SELECT COUNT(*) FROM period_days").fetchone()[0], 1)
                if starting_version >= 3:
                    self.assertEqual(db.execute("SELECT COUNT(*) FROM daily_wellness").fetchone()[0], 1)
                if starting_version >= 4:
                    self.assertEqual(db.execute("SELECT COUNT(*) FROM meal_entries").fetchone()[0], 1)
                if starting_version >= 6:
                    self.assertEqual(db.execute("SELECT COUNT(*) FROM symptom_entries").fetchone()[0], 1)
                    self.assertEqual(db.execute("SELECT COUNT(*) FROM doctor_visit_notes").fetchone()[0], 1)
                    self.assertEqual(db.execute("SELECT COUNT(*) FROM knowledge_entries").fetchone()[0], 1)
                if starting_version >= 7:
                    self.assertEqual(db.execute("SELECT COUNT(*) FROM mood_checkins").fetchone()[0], 1)
                self.assertEqual(db.execute("SELECT value FROM app_meta WHERE key='schema_version'").fetchone()[0], str(CURRENT_VERSION))
                self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")

    def test_upgraded_and_fresh_databases_have_the_same_columns(self):
        fresh = self.connect()
        fresh.executescript(INITIAL_SCHEMA)
        upgraded = self.upgrade(self.build_version(7), 7)
        for table in ("symptom_entries", "journal_entries", "mood_checkins", "meal_entries", "sleep_logs", "activity_logs", "water_logs"):
            names = lambda db: [row[1] for row in db.execute(f"PRAGMA table_info({table})")]
            self.assertEqual(names(upgraded), names(fresh))
        self.assertEqual(upgraded.execute("SELECT severity, location FROM symptom_entries").fetchone(), (6, None))

    def test_new_table_constraints(self):
        db = self.connect()
        db.executescript(INITIAL_SCHEMA)
        db.execute("INSERT INTO symptom_entries (date, symptom, severity, note, created_at, updated_at) VALUES ('2026-02-01', 'cramps', 4, 'Pain', 't', 't')")
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("INSERT INTO symptom_entries (date, symptom, severity, created_at, updated_at) VALUES ('2026-02-01', 'cramps', 2, 't', 't')")
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("INSERT INTO symptom_entries (date, symptom, severity, created_at, updated_at) VALUES ('2026-02-01', 'other', 11, 't', 't')")
        db.execute("INSERT INTO doctor_visit_notes (visit_date, reason, questions, created_at, updated_at) VALUES ('2026-02-10', 'Discuss symptoms', 'What should I track?', 't', 't')")
        db.execute("INSERT INTO knowledge_entries (category, title, content, created_at, updated_at) VALUES ('cycle', 'My questions', 'Bring these to my visit', 't', 't')")
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("INSERT INTO knowledge_entries (category, title, content, created_at, updated_at) VALUES ('unknown', 'Invalid', 'Content', 't', 't')")
        db.execute("INSERT INTO mood_checkins (date, slot, mood, energy, stress, note, created_at, updated_at) VALUES ('2026-02-01', 'morning', 'good', 4, 2, 'Calm start', 't', 't')")
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("INSERT INTO mood_checkins (date, slot, mood, created_at, updated_at) VALUES ('2026-02-01', 'morning', 'low', 't', 't')")
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("INSERT INTO mood_checkins (date, slot, mood, created_at, updated_at) VALUES ('2026-02-01', 'midnight', 'good', 't', 't')")
        self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")

    def test_active_cycle_and_foreign_key_invariants(self):
        db = self.connect()
        db.executescript(INITIAL_SCHEMA)
        db.execute("INSERT INTO cycles (start_date, created_at, updated_at) VALUES ('2026-02-01', 't', 't')")
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("INSERT INTO cycles (start_date, created_at, updated_at) VALUES ('2026-02-02', 't', 't')")
        db.execute("INSERT INTO cycles (start_date, end_date, created_at, updated_at) VALUES ('2026-02-03', '2026-02-05', 't', 't')")
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("INSERT INTO period_days (cycle_id, date, flow, created_at) VALUES (99, '2026-02-04', 'light', 't')")
        db.execute("INSERT INTO period_days (cycle_id, date, flow, created_at) VALUES (1, '2026-02-01', 'medium', 't')")
        db.execute("DELETE FROM cycles WHERE id = 1")
        self.assertEqual(db.execute("SELECT COUNT(*) FROM period_days WHERE cycle_id = 1").fetchone()[0], 0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
