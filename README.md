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

- **Phase 1 — foundation:** Expo Router shell, five-tab navigation, local profile onboarding, versioned SQLite schema (v5), SQLCipher startup gate, SecureStore database key and GitHub Actions checks.
- **Phase 2 — cycle tracking:** period start/end and daily flow records, historical dates, calendar, median-based estimates and input validation. Broader integrity and migration tests remain.
- **Phase 3 — daily wellness:** mood, energy, stress, hydration, sleep, activity, notes, meal journal and descriptive pattern summaries with sample thresholds.
- **Phase 4 — local intelligence:** cycle-day energy and stress/sleep comparisons, descriptive only and without diagnostic or causal claims.
- **Phase 5 — reminders:** five optional daily local reminders, individual switches, permission handling and local settings persistence.
- **Phase 6 — privacy and reliability (in progress):** local data deletion and schema checks are implemented. Encrypted export/restore, deeper migration tests and physical-device verification remain.
- **Phase 7 — release (not started):** production build, device QA, accessibility and release readiness.

## Privacy and safety

Avelune is designed for local-only use: no account, analytics SDK, remote API or cloud sync. The database key is generated on-device and stored in SecureStore. Android backup is disabled in app configuration. These settings still require verification in a native build.

Data deletion clears profile, cycle, wellness, meal and app settings records. It does not uninstall the app or erase the database encryption key.

No encrypted export/restore feature is available yet. Do not treat ordinary file exports or device backups as a secure health-data backup.

Avelune is not a medical device. Cycle estimates are approximate and must not be presented as diagnosis, fertility guarantees or contraception guidance.
