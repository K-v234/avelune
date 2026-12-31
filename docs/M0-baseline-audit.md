# M0 baseline audit

Baseline commit: `f63cf49` on `main`. Release APK artifact: about 62 MB (zipped, all CPU types). Database schema version: 7.

## Where each existing feature goes

| Feature today | Current place | 2.0 place |
|---|---|---|
| Cycle ring, estimates, confidence | Home | Today, Cycle |
| Quick mood and water, care routines, breathing, love note reveal | Home | Today |
| Calendar, history | Calendar | Cycle |
| Period add, edit, delete; check-ins, symptoms, daily wellness, meals | Track | Track |
| Patterns, cycle lengths, Cycle Replay, Wellness Memory | Insights | Insights |
| Love note editor, reminders, Gentle Mode, doctor notes, library, lock, backup, delete | Profile | You |

## Tables and what the plan still needs

Existing: profile, app_settings, cycles, period_days, daily_wellness, mood_checkins, symptom_entries, meal_entries, doctor_visit_notes, knowledge_entries.

Missing (each needs a versioned migration plus backup, restore and delete coverage): journal and tags, sleep start/end and quality, activity type and intensity, symptom location and 1-10 severity, hydration entries, comfort routines, assistant history, insight evidence. Love notes live in app_settings.

Note: symptom severity is limited to 1-5 by a database check, so 1-10 needs a table rebuild that preserves rows.

## Tests

Jest unit tests for repositories, prediction, backup-related logic and theme contrast. One Maestro emulator journey.

## Not measured

No physical device testing, performance baseline, accessibility review or light-theme visual review has been done.

## Plan items needing a decision

- A local language model adds hundreds of MB or more to storage and needs testing on her phone's memory.
- A validated machine-learning model needs data we do not have; rules and statistics are the honest option.

## M4 progress (schema 8)

Done: journal, symptom location and duration, body map, quick-log grid. Version 7 backups still restore. Not done: sleep start/end/quality, activity type and intensity, hydration entries and goal, mood intensity, meal time, symptom severity 1-10 (needs a table rebuild).

## M4 part 2 (schema 9)

Done: sleep times and quality, activity type and intensity, water entries with optional goal, mood intensity, meal time. Versions 7 and 8 backups still restore. Symptom severity stays 1-5 by choice.

## M5 Insights

Tabbed analytics, day-by-day Cycle Replay, hideable Wellness Memory, doctor summary PDF (expo-print). PDF export needs a check on a real phone.

## M6 Assistant

On-device rule engine with record permissions, evidence and history. No language model or trained ML: a local model would add hundreds of MB and there is no data to validate ML.

## M7 You

Added editable reminder times, water/reflection/custom reminders, quiet hours, love note edit/favorite/search, comfort favorites and notes, About. Not done: accent choice, motion intensity, units, date format, assistant tone.

## M8 Hardening

Fixed: a crisis message could be saved by the next assistant question. Buttons have roles and larger touch areas; theme text contrast is tested. Version 2.0.0. Still open: real-phone testing (upgrade, restore, reminders, PDF, TalkBack, large font, speed) and a private release signing key.
