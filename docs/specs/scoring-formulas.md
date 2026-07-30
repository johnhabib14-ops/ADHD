# DCAIT-1 Scoring Formulas

All summary scores are derived from trial-level records.

## Extreme-rate correction (loglinear)

```
adjustedHitRate = (hits + 0.5) / (targetTrials + 1)
adjustedFalseAlarmRate = (falseAlarms + 0.5) / (nontargetTrials + 1)
```

## Detectability

```
d' = Z(adjustedHitRate) - Z(adjustedFalseAlarmRate)
```

Higher raw d′ = better discrimination. Do not reverse-score internally.

## Response criterion

```
c = -0.5 * [Z(adjustedHitRate) + Z(adjustedFalseAlarmRate)]
```

- Positive c: conservative  
- Negative c: liberal  
- Near zero: balanced  

## Vigilance rates

```
omissionRate = missedTargets / totalTargets
falseAlarmRate = responsesToNontargets / totalNontargets
hitRate = correctTargetResponses / totalTargets
```

## Inhibition rates

```
commissionRate = responsesToNoGo / totalNoGo
goOmissionRate = goOmissions / totalGo
prematureResponseRate = responsesBelow120ms / totalTrials
```

## Reaction time

Primary: **median** valid hit / go RT.

Also: mean, SD, MAD, CV (= SD / mean), 90th percentile.

## Lapses (report separately)

- Valid RT &gt; 600 ms  
- RT &gt; median + 2.5 × MAD  
- Longest omission sequence  
- Blocks with ≥1 omission  
- 90th percentile RT  

## Post-error slowing

```
PES = median(RT after commission) - median(RT after successful inhibition)
```

Use medians of valid go RTs on the subsequent go trial.

## Block / ISI slopes

Ordinary least-squares slope across blocks 1–4 (or ISI levels 1000, 1500, 2200) for median RT, omission rate, commission rate, RT CV.

## Policy

No composite impulsivity index. No ADHD score, T-scores, clinical cutoffs, or “elevated” labels in v0.1.
