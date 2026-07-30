# DCAIT-1 v0.1 Manual Acceptance and Usability Pilot Protocol

**Status:** Manual validation support is implemented. No category is Passed until an administrator enters a real result.

**Not:** psychometric validation, ADHD diagnosis, or class data collection.

## 1. Lock the research build

```bash
git status
git checkout dcait-v0.1-validation   # or the freeze commit
VITE_DCAIT_VALIDATION=true pnpm --filter @dcait/desktop tauri dev
```

Record before testing:

| Field | Value |
| --- | --- |
| Git commit | (from validation banner / `git rev-parse HEAD`) |
| Assessment version | DCAIT-1 |
| Scoring version | (banner) |
| Generator version | (banner) |
| Validity version | (banner) |
| Database schema version | (banner) |
| Laptop model | |
| Operating system | |
| Display refresh rate | |
| Keyboard type | |

Do not test from a dirty working tree for formal acceptance. The app blocks `Passed` when the tree is dirty or versions drift from `docs/validation/frozen-build-manifest.json`.

## 2. Hardware acceptance matrix

Open **Manual acceptance → Hardware matrix**. One administration may satisfy multiple categories.

| Category | Min runs |
| --- | ---: |
| Normal uninterrupted administration | 5 |
| Vigilance-first order | 3 |
| Inhibition-first order | 3 |
| Different random seeds | 5 |
| Deliberate focus loss | 2 |
| Repeated keypress behavior | 2 |
| Premature responses | 2 |
| Late responses | 2 |
| Forced shutdown and resume | 3 |
| Shutdown during block transition | 1 |
| Shutdown during scoring/export | 1 |

Per run, verify: 400 scored trials, no duplicates/missing IDs, correct order/blocks, seed reconstruction, SQLite↔exports↔audit↔report agreement, focus/premature/repeat classification, deterministic resume.

Any mismatch is a hard failure — log an issue (severity high/critical as appropriate).

## 3. Camera timing check (240 fps)

Use the validation onset marker. Record ≥3 Vigilance and ≥3 Inhibition segments (begin/middle/end), ≥20 stimulus transitions per segment.

Log each segment under **Camera log**. Do not infer millisecond display latency from software timestamps.

## 4. Usability pilot (5–8 adults)

Participant code only. After each condition, ask the eight required questions and record rule explanation in their own words. No clinical interpretation.

Pass criteria include: ≥80% pass practice first attempt; ≤1 participant confuses active condition after practice; no repeated symbol misidentification; no systematic accidental-keypress pattern.

## 5. Software pass gate

Overall **Passed** only when all matrix minima are met, camera logs ≥6, usability N≥5, no open high/critical issues, integrity hard-failure count is 0, and formal freeze identity matches.

Export reports from **Reports** (JSON + Markdown).

## 6. Version lock

Do not casually change trial timing, trial counts, target frequency, response window, stimuli, instructions, practice threshold, validity rules, or scoring formulas. Any such change requires a new version and a new validation cycle.
