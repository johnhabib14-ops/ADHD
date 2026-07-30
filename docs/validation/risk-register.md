# Validation Gate Risk Register

| Risk | Mitigation |
|------|------------|
| rAF schedule drift | Timing summary + camera procedure; version bump if schedule algorithm changes |
| CI timing of 1000-seed suite | Dedicated test with 120s timeout; report artifact |
| Float drift in d′ | Shared normsInv; 1e-9 tolerance; audit intermediates |
| Camera marker in production | Dual env flags + `assertReleaseHasNoCameraMarker` |
| Resume corruption | `resolveResumeState` + integrity reconcile; invalid ≠ resumable |
| Treating CI green as psychometrics | Disclaimers on audit, timing summary, acceptance UI, freeze doc |
