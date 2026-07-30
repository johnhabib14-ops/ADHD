# DCAIT-1 v0.1 Acceptance Criteria

Automated software tests prove engineering invariants. They do **not** establish psychometric validity or physical display latency.

## Automated (CI)

Run: `pnpm --filter @dcait/core test`

- [x] Generator unit constraints + seed reproducibility
- [x] Generator ×1000 scale suite (`docs/validation/reports/generator-1000.json`)
- [x] Golden scoring fixtures (`docs/validation/golden-fixture-workbook.md`)
- [x] Scoring audit + rescore identity
- [x] Timing summary math
- [x] Export reconciliation helpers
- [x] Recovery `resolveResumeState`
- [x] Camera marker blocked in production env

## Manual / hardware (AcceptanceRunner)

Enable validation mode:

```bash
VITE_DCAIT_VALIDATION=true pnpm --filter @dcait/desktop tauri dev
```

Record in-app via **Acceptance runner**:

- [ ] 5 uninterrupted full administrations
- [ ] 3 deliberate focus-loss administrations
- [ ] 2 interrupt + recover
- [ ] 2 rapid/repeated keypress
- [ ] Both condition orders
- [ ] Multiple seeds
- [ ] Boundary RT probes
- [ ] Export reconciliation on real Tauri export
- [ ] Camera procedure (`docs/validation/camera-240fps-procedure.md`) with marker build
- [ ] Usability debriefs (5–8 people)

## Pass criteria

See Validation Gate plan. Fail honestly if timing engineering targets are missed on the class laptop.

## Freeze

Before class data collection: `docs/validation/scoring-model-freeze-v0.1.md` and set `RELEASE_LOCKED=true`.
