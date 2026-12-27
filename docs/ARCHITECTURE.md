# Avelune offline-first architecture

## Architecture decision

Avelune is a local-first Android wellness journal. Its core must remain fully functional without internet, account creation, remote services or cloud AI.

## Layering

```
Expo Router screens
  -> Feature UI components
    -> Feature application/read models
      -> Domain calculations and validation
        -> Local repositories
          -> SQLite / SQLCipher
            -> Android Keystore-backed SecureStore key
```

### UI layer
- Screens compose feature components and present loading, empty, success and recoverable-error states.
- UI must not issue ad-hoc SQL except for temporary legacy code being migrated behind a repository.
- Every interactive control has an accessible label, role, state and disabled/busy behaviour.

### Feature/domain layer
- Cycle, symptom, wellness, check-in and records logic stays in feature modules.
- Calculations are pure functions where possible and have deterministic unit tests.
- Insights must carry sample sizes, missing-data behaviour and explanatory limitations.

### Persistence layer
- SQLite is the source of truth; SQLCipher protects the database at rest.
- All writes that depend on a prior read use an exclusive transaction.
- Schema changes are additive migrations with preservation tests.
- No repository may silently discard or reset user data on error.

### Device services
- Notifications, file access, sharing and secure key storage are isolated behind service modules.
- Device services must be optional: core logging and insights remain usable if permission is denied or a service is unavailable.
- Notifications are local and opt-in by default.

## Offline guarantees

- No remote API is required for app launch, onboarding, logging, calendar, insights, export or restore.
- Do not add network-dependent AI, analytics, remote fonts, remote images or cloud sync to core flows.
- Any future import/export format must be usable without a server.
- Dependency additions require a privacy/data-flow review.

## Privacy boundaries

- Health and wellness records are sensitive. Minimise collection, avoid logging values, avoid including records in crash reports, and never transmit them by default.
- Encryption is not a substitute for secure deletion or user-controlled backup handling.
- Explain that exported backup copies are outside Avelune's control once saved elsewhere.
- The database key must not be regenerated over an existing encrypted database if the secure key is missing.

## Reliability rules

- Validate inputs at repository boundaries and enforce important invariants in SQLite constraints.
- Use transactions for multi-row operations and read-modify-write flows.
- Validate integrity and foreign keys after migrations and restore.
- Never auto-reset on corruption or a key mismatch. Fail closed with recovery guidance.
- Test date calculations independently of the device timezone and DST.

## Quality gates

1. Unit tests for pure domain logic and repository validation.
2. Integration tests against SQLite for transactions, constraints and migrations.
3. Native Android tests for SQLCipher, file picker, notifications and data deletion.
4. Maestro end-to-end coverage for primary user journeys.
5. Physical-device smoke tests before public release.
