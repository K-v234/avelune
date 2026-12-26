# Local database

The app uses Expo SQLite with SQLCipher enabled for native builds. The encryption key is generated locally and stored in Android Keystore-backed SecureStore. The database must fail closed if SQLCipher is unavailable.

Before real health records are entered, validate encryption on a physical Android device, confirm backup exclusion, test key loss/recovery behavior, and review export/restore. Never log the key or sensitive health data.