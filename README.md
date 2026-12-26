# Avelune

Avelune is a private, offline-first menstrual wellness app. This Phase 1 starter establishes the Expo application shell, navigation, visual system, local SQLite persistence, and a first-run onboarding flow.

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

## Phase 1 scope

- Expo Router tabs: Home, Calendar, Track, Insights, Profile
- Design tokens and reusable UI components
- SQLite schema initialization and version marker
- SQLCipher configuration for native builds
- SecureStore-backed database key generation
- First-run profile onboarding and local profile persistence

Cycle logging, wellness logging, predictions, insight generation, reminder scheduling, encrypted export/restore, and production QA are subsequent phases.

## Privacy and safety

Avelune is designed for local-only use: no account, analytics SDK, remote API, or cloud sync. The database key is generated on-device and stored in SecureStore. Never log, commit, or expose it.

This is a foundation, not a completed security certification. Before storing real sensitive health records, review backup behavior, key lifecycle, device compromise assumptions, and export/restore. The app is not a medical device; future cycle estimates must not be presented as diagnosis or contraception.
