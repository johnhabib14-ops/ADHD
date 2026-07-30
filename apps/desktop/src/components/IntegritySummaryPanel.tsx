import type { IntegritySummary } from '@dcait/core';

interface Props {
  integrity: IntegritySummary;
}

export function IntegritySummaryPanel({ integrity }: Props) {
  const fail = integrity.hard_failure;

  return (
    <section
      className={`panel integrity-summary${fail ? ' integrity-summary--fail' : ' integrity-summary--pass'}`}
      aria-label="Post-run integrity summary"
    >
      <span className="panel-kicker">Post-run check</span>
      <h2>Integrity summary</h2>
      <p className={fail ? 'banner' : 'banner banner--ok'} role="status">
        {fail ? 'HARD FAILURE — do not treat this run as acceptance evidence' : 'Integrity checks clear'}
      </p>

      <div className="ma-stat-row">
        <div className="stat-tile">
          <span className="stat-tile__label">Scored trials</span>
          <span className="stat-tile__value">
            {integrity.observed_scored_trials}/{integrity.expected_scored_trials}
          </span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile__label">Duplicates</span>
          <span className="stat-tile__value">{integrity.duplicate_trial_keys.length}</span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile__label">Missing IDs</span>
          <span className="stat-tile__value">{integrity.missing_trial_keys.length}</span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile__label">Seed rebuild</span>
          <span className="stat-tile__value stat-tile__value--sm">
            {integrity.seed_reconstruction_ok ? 'OK' : 'FAIL'}
          </span>
        </div>
      </div>

      <ul className="integrity-checks">
        <li className={integrity.seed_reconstruction_ok ? 'ok' : 'bad'}>
          Seed reconstruction: {integrity.seed_reconstruction_detail}
        </li>
        <li className={integrity.reconciliation.ok ? 'ok' : 'bad'}>
          Export reconciliation: {integrity.reconciliation.ok ? 'PASS' : 'FAIL'} (
          {integrity.reconciliation.mismatches.length} mismatches)
        </li>
      </ul>

      <h3>Counts by condition × block</h3>
      <ul className="ma-progress-list">
        {Object.entries(integrity.counts_by_condition_block)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([k, v]) => (
            <li key={k}>
              {k}: {v}
              {v !== 50 ? ' (expected 50 for completed blocks)' : ''}
            </li>
          ))}
      </ul>

      {integrity.failure_reasons.length > 0 && (
        <>
          <h3>Failure reasons</h3>
          <ul className="integrity-fails">
            {integrity.failure_reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </>
      )}

      <p className="disclaimer">
        Any disagreement between SQLite, JSON, CSV, scoring audit, or report is a hard failure for
        manual acceptance.
      </p>
    </section>
  );
}
