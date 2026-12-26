#!/usr/bin/env python3
"""Run the application's actual SQLite schema and every supported migration."""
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

    def apply_upgrade(self, starting_version):
        db = self.connect()
        if starting_version == 0:
            db.executescript(INITIAL_SCHEMA)
            db.execute(f"PRAGMA user_version = {CURRENT_VERSION}")
            return db

        db.execute("CREATE TABLE app_meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)")
        db.executescript(MIGRATIONS[1])
        db.execute("INSERT INTO cycles (start_date, created_at, updated_at) VALUES ('2026-01-01', 't', 't')")
        db.execute("INSERT INTO period_days (cycle_id, date, flow, created_at) VALUES (1, '2026-01-01', 'medium', 't')")
        db.execute("INSERT INTO app_meta (key, value) VALUES ('schema_version', '2')")
        if starting_version >= 2:
            db.executescript(MIGRATIONS[2])
            db.execute("INSERT INTO daily_wellness (date, water_ml, created_at, updated_at) VALUES ('2026-01-02', 500, 't', 't')")
        if starting_version >= 3:
            db.executescript(MIGRATIONS[3])
            db.execute("INSERT INTO meal_entries (date, meal_type, description, created_at, updated_at) VALUES ('2026-01-02', 'breakfast', 'Oats', 't', 't')")
        if starting_version >= 5:
            db.executescript(MIGRATIONS[4])
        if starting_version >= 6:
            db.executescript(MIGRATIONS[5])
        db.execute(f"PRAGMA user_version = {starting_version}")
        for next_version in range(starting_version + 1, CURRENT_VERSION + 1):
            self.assertIn(next_version - 1, MIGRATIONS)
            db.executescript(MIGRATIONS[next_version - 1])
            db.execute(f"PRAGMA user_version = {next_version}")
        return db

    def test_migration_chain_is_complete(self):
        self.assertEqual(sorted(MIGRATIONS), list(range(1, CURRENT_VERSION)))
        self.assertGreaterEqual(CURRENT_VERSION, 1)

    def test_fresh_install_creates_all_tables_and_metadata(self):
        db = self.apply_upgrade(0)
        tables = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        self.assertTrue({
            "app_meta", "profile", "app_settings", "cycles", "period_days", "daily_wellness",
            "meal_entries", "symptom_entries", "doctor_visit_notes", "knowledge_entries", "mood_checkins",
        }.issubset(tables))
        self.assertEqual(db.execute("SELECT value FROM app_meta WHERE key='schema_version'").fetchone()[0], str(CURRENT_VERSION))
        self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")

    def test_each_supported_upgrade_preserves_existing_rows(self):
        for starting_version in range(1, CURRENT_VERSION):
            with self.subTest(starting_version=starting_version):
                db = self.apply_upgrade(starting_version)
                self.assertEqual(db.execute("SELECT COUNT(*) FROM cycles").fetchone()[0], 1)
                self.assertEqual(db.execute("SELECT COUNT(*) FROM period_days").fetchone()[0], 1)
                if starting_version >= 2:
                    self.assertEqual(db.execute("SELECT COUNT(*) FROM daily_wellness").fetchone()[0], 1)
                if starting_version >= 3:
                    self.assertEqual(db.execute("SELECT COUNT(*) FROM meal_entries").fetchone()[0], 1)
                self.assertEqual(db.execute("SELECT value FROM app_meta WHERE key='schema_version'").fetchone()[0], str(CURRENT_VERSION))
                self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")

    def test_new_tables_enforce_types_lengths_and_dates_are_preserved(self):
        db = self.apply_upgrade(0)
        db.execute("INSERT INTO symptom_entries (date, symptom, severity, note, created_at, updated_at) VALUES ('2026-02-01', 'cramps', 4, 'Pain before sleep', 't', 't')")
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("INSERT INTO symptom_entries (date, symptom, severity, created_at, updated_at) VALUES ('2026-02-01', 'cramps', 2, 't', 't')")
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("INSERT INTO symptom_entries (date, symptom, severity, created_at, updated_at) VALUES ('2026-02-01', 'other', 8, 't', 't')")
        db.execute("INSERT INTO doctor_visit_notes (visit_date, reason, questions, created_at, updated_at) VALUES ('2026-02-10', 'Discuss recurring symptoms', 'What should I track?', 't', 't')")
        db.execute("INSERT INTO knowledge_entries (category, title, content, created_at, updated_at) VALUES ('cycle', 'My questions', 'Bring these questions to my next appointment.', 't', 't')")
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("INSERT INTO knowledge_entries (category, title, content, created_at, updated_at) VALUES ('unknown', 'Invalid', 'Content', 't', 't')")
        self.assertEqual(db.execute("SELECT symptom FROM symptom_entries").fetchone()[0], "cramps")
        self.assertEqual(db.execute("SELECT COUNT(*) FROM doctor_visit_notes").fetchone()[0], 1)
        self.assertEqual(db.execute("SELECT COUNT(*) FROM knowledge_entries").fetchone()[0], 1)
        db.execute("INSERT INTO mood_checkins (date, slot, mood, energy, stress, note, created_at, updated_at) VALUES ('2026-02-01', 'morning', 'good', 4, 2, 'Calm start', 't', 't')")
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("INSERT INTO mood_checkins (date, slot, mood, energy, stress, created_at, updated_at) VALUES ('2026-02-01', 'morning', 'low', 2, 4, 't', 't')")
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("INSERT INTO mood_checkins (date, slot, mood, energy, stress, created_at, updated_at) VALUES ('2026-02-01', 'midnight', 'good', 3, 2, 't', 't')")
        self.assertEqual(db.execute("SELECT mood FROM mood_checkins").fetchone()[0], "good")
        self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")

    def test_database_constraints_and_foreign_keys_are_enforced(self):
        db = self.apply_upgrade(0)
        db.execute("INSERT INTO cycles (start_date, created_at, updated_at) VALUES ('2026-02-01', 't', 't')")
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("INSERT INTO period_days (cycle_id, date, flow, created_at) VALUES (2, '2026-02-01', 'invalid', 't')")
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("INSERT INTO daily_wellness (date, energy, water_ml, created_at, updated_at) VALUES ('2026-02-01', 9, 0, 't', 't')")
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("INSERT INTO meal_entries (date, meal_type, description, created_at, updated_at) VALUES ('2026-02-01', 'other', 'Tea', 't', 't')")
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("INSERT INTO cycles (start_date, created_at, updated_at) VALUES ('2026-02-02', 't', 't')")
        db.execute("INSERT INTO cycles (start_date, end_date, created_at, updated_at) VALUES ('2026-02-03', '2026-02-05', 't', 't')")
        db.execute("DELETE FROM cycles WHERE id = 1")
        self.assertEqual(db.execute("SELECT COUNT(*) FROM period_days WHERE cycle_id = 1").fetchone()[0], 0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
