# Golden Fixture Workbook

Hand-verified expectations for `@dcait/core` golden tests in `tests/golden-scoring.test.ts`.

Fixtures use compact mini-blocks (2 critical + 8 noncritical) unless noted. Engine formulas match `docs/specs/scoring-formulas.md`.

| Fixture | Hand-verified expectation |
|---------|---------------------------|
| perfect_both | omission=0, FA=0, commission=0, go omission=0; median hit RT=300; median go RT=280; d′=dPrime(2,2,0,8) |
| no_responses | vigilance omission=1; FA=0; go omission=1; commission=0; LOW_EXPECTED_RESPONDING flag |
| respond_all | hit=1; FA=1; commission=1; go omission=0 |
| one_omission | omissions=1; omissionRate=0.5; hitRate=0.5 |
| one_false_alarm | falseAlarms=1; FA rate=1/8 |
| one_commission | commissions=1; commissionRate=0.5 |
| premature_burst | 2/4 premature; premature rate=0.5 |
| late_responses | RT 950 marked late; excluded from valid hit RT count |
| repeated_keypress | trialsWithRepeatedResponse=1; totalRepeatedKeypresses=3 |
| extreme_sdt | perfect uses loglinear d′; inverted uses dPrime(0,2,8,8) |
| block_rt_slowing | block median RTs 240,280,320,360 → OLS slope=40 |
| isi_error_rise | omission at 1000=0, at 2200=1; positive ISI omission slope |
| post_error_slowing | PES = 400 − 350 = 50 |
| too_few_valid_rt | TOO_FEW_VALID_RT and INCOMPLETE_SESSION flags |

These tests lock engineering correctness of scoring. They are **not** psychometric validation.
