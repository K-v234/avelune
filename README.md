# Avelune

Avelune is a private, offline-first menstrual wellness app. It is being built phase by phase for Android using Expo, React Native and TypeScript.

> **Brand note:** Avelune is a working name, not a trademark or domain clearance. Check availability before public release.

## Requirements

- Node.js LTS
- npm and Git
- Android phone with Expo Go for UI-only preview, or an EAS development build for native SQLCipher testing
- Expo account for EAS cloud builds

Android Studio is not required locally when using EAS Build.

## Install

```bash
npm install
npx expo install --fix
npx expo-doctor
npm run typecheck
npm test -- --runInBand
```

## Android development build

SQLCipher is enabled and the app must fail closed if encryption is unavailable. Expo Go does not include SQLCipher, so use a native development build:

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

### Phase 1 — foundation
- Expo Router app shell and five-tab navigation
- Local profile onboarding
- SQLite schema versioning and migration scaffolding
- SQLCipher initialization with a SecureStore-held key
- TypeScript and Jest CI workflow

### Phase 2 — cycle tracking (in progress)
- Start and end period records
- Record daily flow levels
- Historical period dates
- Cycle interval summaries and cautious next-period estimates
- Interactive month-grid calendar and historical period list
- Edit previously logged flow and add missing flow days within a period
- Robust median-based cycle estimates that ignore implausible intervals

### Phase 3 — daily wellness (in progress)
- Version 3 database migration for local daily wellness records
- Daily mood, energy, stress, hydration, sleep, activity and personal note fields
- Quick-add water amounts and editable daily totals
- Offline meal journal for breakfast, lunch, dinner and snacks
- Input validation, date-scoped check-ins and local meal history
- Deterministic wellness summaries: logged mood counts, averages and cautious stress/sleep comparisons with minimum sample thresholds

Still pending: broader cycle integrity and migration tests, reminders, export/restore, and physical-device SQLCipher verification.

## Privacy and safety

Avelune is designed for local-only use: no account, analytics SDK, remote API, or cloud sync. The database key is generated on-device and stored in SecureStore. Never log, commit, or expose it.

This is not a completed security certification. Before storing real sensitive health records, review backup behavior, key lifecycle, device compromise assumptions, and export/restore. The app is not a medical device; cycle estimates are approximate and must not be presented as diagnosis, fertility guarantees, or contraception.
