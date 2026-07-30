# DCAIT-1 Scoring Model Freeze (v0.1)

## Version stamps

| Component | Version |
|-----------|---------|
| Assessment | DCAIT-1 |
| Task | 0.1.0 |
| Generator | 0.1.0 |
| Scoring | 0.1.0 |
| Validity rules | 0.1.0 |
| Report | 0.1.0 |
| Database schema | 0.1.0 |

`RELEASE_LOCKED` in `@dcait/core` is currently `false`. Flip to `true` when classroom pilot collection begins.

## Locked parameters (must not change under freeze)

- Stimulus duration: 200 ms
- Valid RT window: 120–900 ms
- ISI set: 1000 / 1500 / 2200 ms
- Critical stimulus: `diamond_dot`
- Target probability: 20% (10/50 per block)
- Sequence constraints: ≤2 consecutive critical; ≤7 consecutive noncritical
- Scoring formulas (loglinear d′, c, medians, slopes, PES)
- Validity thresholds documented in `docs/specs/validity-rules.md`

## Policy

Once pilot collection starts:

1. Set `RELEASE_LOCKED = true`.
2. Do not change timing, probabilities, critical stimulus, RT bounds, scoring formulas, or validity thresholds.
3. Any substantive change requires a new task version and prevents pooling with v0.1 data.

Automated software tests do **not** constitute psychometric validation.
