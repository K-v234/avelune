# Avelune

Avelune is a private, offline-first menstrual wellness app for Android, built with Expo, React Native and TypeScript.

> **Brand note:** Avelune is a working name, not trademark or domain clearance. Check availability before public release.

## Requirements

- Node.js LTS, npm and Git
- Expo account for EAS cloud builds
- Android phone and an EAS development build for native SQLCipher testing

Expo Go can be used for UI-only previews, but it does not include the SQLCipher native configuration required by this app.

## Install and check

```bash
npm install
npx expo install --fix
npx expo-doctor
npm run typecheck
npm test -- --runInBand
```

## Android builds

```bash
npx eas login
npx eas build:configure
npx eas build --platform android --profile development
npx expo start --dev-client
```

For an installable internal preview APK:

```bash
npx eas build --platform android --profile preview
```

## Implementation status

- **Phase 1 — foundation:** Expo Router shell, five-tab navigation, local profile onboarding, versioned SQLite schema (v7), SQLCipher startup gate, SecureStore database key and GitHub Actions checks.
- **Phase 2 — cycle tracking:** period start/end, daily flow and symptom logs, historical dates, calendar, median-based estimates and input validation.
- **Phase 3 — daily wellness:** four time-slot Smart Check-ins, daily energy, stress, hydration, sleep, activity, notes and meal journal.
- **Phase 4 — local intelligence:** Cycle Replay, What Changed, Wellness Memory and evidence-thresholded comparisons; descriptive only, with no diagnostic or causal claims.
- **Phase 5 — reminders:** five optional daily local reminders, individual switches, permission handling and local settings persistence.
- **Phase 6 — privacy and reliability:** local data deletion across every user-content table, SQLCipher startup verification, passphrase-protected `.avlbackup` export/restore, schema validation and transactional restore are implemented. The v7 mood-check-in table is included in backup, restore and deletion. Android release-APK compilation and emulator checks are configured in CI; physical-device verification remains a release gate.
- **Phase 7 — release (in progress):** automated native Android compilation and emulator smoke tests are configured. A signed EAS release still requires the repository's `EXPO_TOKEN` and `EAS_PROJECT_ID` secrets, and final physical-device QA.

## Cycle features

- Cycle ring, phase of the day and self-care tips
- Next three period estimates, fertile window and ovulation estimate (calendar method, never contraception)
- Add past periods in any order; edit or delete any period
- App lock, discreet period heads-up, doctor summary, breathing guide

## Privacy and safety

Avelune is designed for local-only use: no account, analytics SDK, remote API or cloud sync. Symptom logs, doctor visit preparation and personal library notes stay in the local encrypted database. The database key is generated on-device and stored in SecureStore. Android backup is disabled in app configuration. These settings still require verification in a native build.

Data deletion clears profile, cycle, symptom, wellness, meal, doctor visit, personal library and app settings records, enables SQLite secure-delete for the operation, checkpoints the WAL, and removes app-private backup copies. Externally saved backup files remain under the user's control. It does not uninstall the app or erase the database encryption key.

Encrypted backups use SQLCipher database export and a user-supplied passphrase. The passphrase is not stored by Avelune. Restores accept only schema-compatible Avelune backup files, validate database integrity and table structure before writing, and replace data rows transactionally. Losing the passphrase makes a backup unrecoverable. Backups should still be stored in a location the user controls.

Avelune is not a medical device. Cycle estimates are approximate and must not be presented as diagnosis, fertility guarantees or contraception guidance.


## Made for her

- **Love notes** (Profile): write a message for any day, period days or a date. It shows sealed on Home.
- **One-tap logging**: mood and water straight from Home.
- **Comfort corner**: timed routines for cramps, tiredness, low mood and sleep.
- **Predictions**: weights recent cycles, leaves out one-off unusual ones and shows its confidence.
