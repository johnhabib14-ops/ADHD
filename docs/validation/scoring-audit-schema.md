# Scoring Audit Schema

```json
{
  "versions": { "assessment_version": "DCAIT-1", "scoring_version": "0.1.0" },
  "metrics": [
    {
      "metric_id": "vigilance.dPrime",
      "formula_id": "z(adjHR)-z(adjFAR)",
      "included_trial_ids": ["sess|vigilance|s|3"],
      "excluded_trial_ids": [],
      "exclusion_reasons": [],
      "intermediates": { "hits": 38, "targets": 40 },
      "value": 2.71
    }
  ],
  "rescore_hash": "a1b2c3d4",
  "scored_at": "ISO-8601",
  "disclaimer": "Engineering traceability only..."
}
```

Produced by `scoreSessionWithAudit()`.
