import type { IntegritySummary } from '@dcait/core';

interface Props {
  integrity: IntegritySummary;
}

export function IntegritySummaryPanel({ integrity }: Props) {
  return (
    <section className="panel">
      <h2>Post-run integrity summary</h2>
      <p className={integrity.hard_failure ? 'banner' : undefined}>
        {integrity.hard_failure ? 'HARD FAILURE' : 'Integrity checks clear'}
      </p>
      <ul>
        <li>
          Scored trials: {integrity.observed_scored_trials} / {integrity.expected_scored_trials}
        </li>
        <li>Duplicate trial keys: {integrity.duplicate_trial_keys.length}</li>
        <li>Missing trial keys: {integrity.missing_trial_keys.length}</li>
        <li>
          Seed reconstruction: {integrity.seed_reconstruction_ok ? 'OK' : 'FAIL'} —{' '}
          {integrity.seed_reconstruction_detail}
        </li>
        <li>
          Export reconciliation: {integrity.reconciliation.ok ? 'PASS' : 'FAIL'} (
          {integrity.reconciliation.mismatches.length} mismatches)
        </li>
      </ul>
      <h3>Counts by condition × block</h3>
      <ul>
        {Object.entries(integrity.counts_by_condition_block).map(([k, v]) => (
          <li key={k}>
            {k}: {v}
          </li>
        ))}
      </ul>
      {integrity.failure_reasons.length > 0 && (
        <ul>
          {integrity.failure_reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
      <p className="disclaimer">
        Any SQLite / JSON / CSV / audit / report disagreement is a hard failure for acceptance.
      </p>
    </section>
  );
}
