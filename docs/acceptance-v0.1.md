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
- [x] Manual acceptance gate helpers (integrity summary, Passed rules, version drift)

## Manual / hardware (Manual acceptance dashboard)

Enable validation mode on the **frozen tag**:

```bash
git checkout dcait-v0.1-validation
pnpm install && pnpm --filter @dcait/core build
VITE_DCAIT_VALIDATION=true pnpm --filter @dcait/desktop tauri dev
```

Record in-app via **Manual acceptance** (see `docs/validation/manual-acceptance-protocol.md`):

- [ ] Hardware matrix minima (uninterrupted, both orders, seeds, focus loss, keypress/RT probes, forced resume, shutdown cases)
- [ ] Export reconciliation on real Tauri export for every completed acceptance run
- [ ] Camera procedure (`docs/validation/camera-240fps-procedure.md`) with validation marker
- [ ] Usability pilot (5–8 adults; eight post-task questions)
- [ ] Issue register: no unresolved high/critical defects
- [ ] Overall dashboard status **Passed** with administrator-entered evidence only

## Pass criteria

See Validation Gate plan and `docs/validation/manual-acceptance-protocol.md`. Fail honestly if timing engineering targets are missed on the class laptop.

## Freeze

Tag: `dcait-v0.1-validation`. Manifest: `docs/validation/frozen-build-manifest.json`.

Before class data collection: `docs/validation/scoring-model-freeze-v0.1.md` and set `RELEASE_LOCKED=true`.
