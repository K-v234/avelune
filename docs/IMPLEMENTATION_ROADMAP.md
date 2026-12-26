# Avelune implementation programme

**Direction:** offline-first. **Priority:** balanced.  
**Working branch:** `engineering/offline-first-foundation`.

## Gate 0 — baseline and audit
- [x] Confirm repository, stack, feature inventory and current schema version.
- [x] Record offline-first architectural constraints.
- [x] Create a severity-ranked engineering audit.
- [ ] Complete detailed screen-by-screen accessibility and UX audit.
- [ ] Record baseline cold-start, memory, battery and APK measurements.

## Gate 1 — persistence correctness
- [x] Make hydration quick-add atomic using an exclusive SQLite transaction.
- [x] Add regression coverage for atomic quick-add and daily cap.
- [ ] Add startup integrity and foreign-key checks.
- [ ] Add backup foreign-key validation before restore and after restore.
- [ ] Verify secure key-loss handling fails closed without creating a replacement key over an existing database.
- [ ] Add deterministic timezone/DST/leap-day tests.

## Gate 2 — privacy and recovery
- [ ] Complete native SQLCipher build and encrypted backup round-trip.
- [ ] Test wrong-passphrase, truncated file, incompatible schema and interrupted restore.
- [ ] Verify deletion of every user-data table, local backup copies, WAL/SHM and notification schedules.
- [ ] Document exported-backup ownership and key-loss recovery limitations.

## Gate 3 — intelligence engine
- [ ] Define stable domain models and typed insight evidence.
- [ ] Unify daily records without double-counting multi-slot check-ins.
- [ ] Add confidence/sample-size and missing-data explanations to every insight.
- [ ] Add cycle estimate uncertainty and guard against stale or sparse data.
- [ ] Keep all intelligence deterministic and on-device in the first release.

## Gate 4 — experience and accessibility
- [ ] Establish reusable design tokens, typography, spacing, controls and form patterns.
- [ ] Audit onboarding, calendar, tracking, insights, profile and destructive actions.
- [ ] Add screen-reader labels, focus order, dynamic type and contrast checks.
- [ ] Add loading, empty, error, success and undo/recovery states consistently.

## Gate 5 — performance and release
- [ ] Measure cold start, screen transitions, database queries, memory, battery and APK size.
- [ ] Set budgets based on measurements and target devices.
- [ ] Pass CI, native build, emulator smoke suite and physical-device checklist.
- [ ] Prepare release notes, privacy disclosure, support/recovery docs and rollback plan.

## Change policy

Implement in small batches. Each batch must include tests, run CI, and be reviewed for offline behaviour, privacy, migration safety, accessibility and performance. Do not call a feature complete merely because a screen or function exists; require end-to-end evidence.
