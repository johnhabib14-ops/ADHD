# Export Reconciliation Procedure

1. Complete a Tauri administration and export.
2. Load trials from SQLite (via session load / archive).
3. Call `reconcileExports({ sqliteTrials, archive, trialCsv, session, reportScores })`.
4. Require `ok === true` (zero mismatches).
5. Confirm trial row counts match across SQLite scored trials, JSON archive, and CSV.
6. Confirm key scores (omission rate, d′, criterion, commission rate) match a fresh `scoreSession` of the same trials.

Desktop export path runs this automatically and surfaces PASS/FAIL in the banner.

CI covers the helper with golden mini-block fixtures.
