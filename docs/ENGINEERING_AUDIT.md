# Avelune engineering audit

**Audit baseline:** `main` at `6b5bf3b110ae6963a52f4b4cd82bee90f207c6c4`  
**Product decision:** offline-first; balanced engineering priorities.  
**Status:** first-pass repository audit. This document distinguishes verified repository facts from release gates that still require native execution.

## Product and system constraints

1. Core journeys must work with airplane mode enabled and without an account.
2. No cloud sync, remote AI inference, analytics SDK, advertising SDK, or network dependency may be introduced into the core application.
3. Personal data remains on-device in SQLCipher; encryption keys remain in Android Keystore-backed SecureStore.
4. Intelligence is descriptive and confidence-aware. It must not diagnose, claim causation, or make contraception/fertility guarantees.
5. Data export, restore, deletion and migrations are first-class product capabilities, not optional utilities.
6. Keep the Android application maintainable as a modular TypeScript/React Native product; avoid premature service abstractions and unnecessary dependencies.

## Repository inventory

- Expo SDK 54, React Native 0.81, React 19, TypeScript 5.9, Expo Router.
- Five tab routes: Home, Calendar, Track, Insights, Profile.
- Versioned SQLite schema v7; seven migration states represented by migrations 1–6 plus fresh schema.
- Feature modules: cycle, wellness, symptoms, reminders, privacy, records.
- Native dependencies: expo-sqlite with SQLCipher, SecureStore, Crypto, Notifications, FileSystem, DocumentPicker and Sharing.
- Automated checks: Python SQLite migration tests, TypeScript type-check, Jest unit tests, Android release APK workflow and Maestro emulator smoke flow.

## Findings

### P0 — release blockers

- Native SQLCipher release compilation and emulator smoke tests must pass on the exact release commit.
- Encrypted backup export, wrong-passphrase rejection, restore, integrity and foreign-key validation must be exercised on the native Android build.
- Data deletion and notification cancellation must be tested end-to-end on emulator and a physical Android device.
- Physical-device validation is required for permission prompts, Android notification channels, background delivery, file-picker interoperability and device storage behaviour.

### P1 — correctness and resilience

- Hydration quick-add previously performed a read followed by a write without a transaction. Concurrent taps could overwrite one another. This audit branch changes it to an exclusive SQLite transaction and adds regression tests.
- Backup validation currently checks SQLite integrity, schema version and table/column shape. Add explicit foreign-key validation to both imported backups and the restored main database.
- Reminder rescheduling cancels current app-owned schedules before scheduling replacements. Failure partway through scheduling can leave a partial schedule; make reconciliation failure-safe and test it.
- Database startup validates SQLCipher availability and schema version, but should also verify database integrity and foreign-key consistency before exposing user journeys.
- Reminder settings parse failures silently fall back to defaults. Surface a recoverable warning rather than silently making the user's configured schedule appear to have changed.
- Home, Track and Insights perform multi-query reads in screen components. Consolidate read models where it materially improves consistency and testability; do not create an abstraction for every query.

### P2 — product and engineering quality

- Introduce a single design-token and reusable form/control layer; current screen-level inline styles make global UX/accessibility changes expensive.
- Add accessibility audits for every primary journey: onboarding, period logging, symptoms, check-ins, backup/restore and deletion.
- Add deterministic tests for daylight-saving boundaries, leap days, invalid calendar dates, future dates and timezone changes.
- Add explicit performance budgets and repeatable measurements for cold start, database query latency, memory, battery and APK size.
- Add a privacy/data-flow review to CI so newly introduced network-capable dependencies and permissions require deliberate review.
- Add release documentation: threat model, data inventory, backup recovery guide, deletion semantics, migration policy and incident response.

## What is already present

- Offline-first app configuration and no account/cloud-sync product flow.
- SQLCipher plugin configuration, SecureStore database key, Android backup disabled.
- Versioned schema and migration test suite.
- Local cycle, symptom, wellness, meals, mood check-ins, doctor preparation and knowledge library.
- Descriptive local insights, cycle replay, reminders, gentle mode.
- Encrypted backup/restore implementation, transactional restore and a native isolated self-test.
- Delete-all workflow and app-private backup cleanup implementation.

Presence in source is not equivalent to native runtime verification. All P0 gates remain release gates until the corresponding workflow/device evidence exists.

## Audit limitations

This is a first-pass audit of the current repository inventory and the database, persistence, privacy, reminders, navigation and core feature modules. It is not a formal penetration test, clinical validation, accessibility certification, or physical-device QA report.
