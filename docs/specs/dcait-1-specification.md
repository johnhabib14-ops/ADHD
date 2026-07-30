# DCAIT-1 Specification (v0.1)

Dual-Condition Attention and Inhibition Task — research instrument.

**Primary domain:** sustained attention  
**Secondary domain:** response inhibition  

Does not diagnose ADHD or generate ADHD probability.

## Conditions

### Condition A: Vigilance

Respond only when the infrequent critical stimulus appears.

### Condition B: Response inhibition

Respond to most stimuli; withhold when the critical stimulus appears.

Both conditions use the same eight geometric stimuli.

## Stimuli

Eight symbols from shapes `{circle, square, triangle, diamond}` × features `{dot, vertical_line}`.

Default critical stimulus: **diamond containing a centered dot** (`diamond_dot`). Configurable without changing the task engine.

Visual: black on neutral light background; fixed size/line weight; ~4–6° visual angle; no animation; no red/green cues; preload before task.

## Timing and structure

| Component | Duration |
|-----------|----------|
| Instructions / calibration | ~2 min |
| Vigilance practice | 30–60 s |
| Vigilance active | 5–6 min |
| Break | 45 s |
| Inhibition practice | 30–60 s |
| Inhibition active | 5–6 min |
| **Total** | ~14–16 min |

Per condition: 4 blocks × 50 trials = 200 trials (400 scored total).

Per block: 10 critical (20%), 40 noncritical.

Trial timing:

1. Stimulus on: 200 ms  
2. Blank until next onset  
3. Valid RT window: 120–900 ms after onset  

Onset-to-onset ISIs: 1000 / 1500 / 2200 ms (balanced within blocks; pseudorandom).

Sequence restrictions:

- ≤2 consecutive critical  
- ≤7 consecutive noncritical  
- No predictable repeating sequences  
- Critical stimuli balanced across ISIs and block positions  
- Store random seed every administration  

## Response key

Space bar. Register initial `keydown` only; ignore keyboard repeat; record repeats separately; fullscreen; log focus loss.

RT classifications:

- &lt;120 ms: premature  
- 120–900 ms: valid  
- &gt;900 ms: late  
- After next stimulus: overflow / new trial association  

## Practice

12 trials per condition. Pass: ≥10/12 correct, ≤1 premature, ≥1 correct on each relevant trial type. Max 3 attempts; then stop, save practice data, set `instruction_comprehension_flag`, no interpretive scores. Practice never scored.

## Condition order

Counterbalanced: half vigilance→inhibition, half inhibition→vigilance.

## Classifications

**Vigilance:** Hit / Omission / False alarm / Correct rejection  

**Inhibition:** Go hit / Go omission / No-go commission / Successful inhibition  

## Version 0.1 completion

Both conditions run end-to-end; seed reproducibility; full trial logging; scoring matches fixtures; CSV/JSON export; basic nonclinical report; offline; no PII; no diagnostic claims; automated tests pass.

## Assessment version

- `assessment_version`: `DCAIT-1`  
- `task_version`: `0.1.0`
