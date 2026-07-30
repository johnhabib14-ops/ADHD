import type { SessionScoreSummary, SessionMeta, TrialRecord, ScoringAudit } from '@dcait/core';
import { PRODUCT_NAME } from '@dcait/core';
import { BrandMark } from './brand/BrandMark';

interface Props {
  session: SessionMeta;
  scores: SessionScoreSummary;
  trials: TrialRecord[];
  audit?: ScoringAudit;
  onExport: () => void;
}

function pct(v: number | null | undefined): string {
  if (v === null || v === undefined) return '—';
  return `${(v * 100).toFixed(1)}%`;
}

function num(v: number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  return v.toFixed(digits);
}

export function ReportView({ session, scores, audit, onExport }: Props) {
  return (
    <section className="report">
      <div className="report-header">
        <div>
          <span className="panel-kicker">Session complete</span>
          <h1>{PRODUCT_NAME} Session Report</h1>
        </div>
        <BrandMark variant="compact" />
      </div>
      <p className="disclaimer">
        These results are based on preliminary pilot reference data and are not intended for
        clinical diagnosis or individual clinical decision-making. Automated software tests are not
        psychometric validation.
      </p>

      <div className="score-grid">
        <div className="score-tile">
          <span className="score-tile__label">Vigilance d′</span>
          <span className="score-tile__value">{num(scores.vigilance.dPrime)}</span>
        </div>
        <div className="score-tile">
          <span className="score-tile__label">Inhibition d′</span>
          <span className="score-tile__value">{num(scores.inhibition.dPrime)}</span>
        </div>
        <div className="score-tile">
          <span className="score-tile__label">Technical valid</span>
          <span className="score-tile__value score-tile__value--md">
            {scores.validity.technicalValid ? 'Yes' : 'No'}
          </span>
        </div>
        <div className="score-tile">
          <span className="score-tile__label">Completion</span>
          <span className="score-tile__value score-tile__value--sm">
            {session.completion_status}
          </span>
        </div>
      </div>

      <h2>1. Administration quality</h2>
      <ul>
        <li>Completion: {session.completion_status}</li>
        <li>Technical valid: {scores.validity.technicalValid ? 'yes' : 'no'}</li>
        <li>Condition order: {session.condition_order}</li>
        <li>Practice attempts (vigilance / inhibition): {session.practice_attempts_vigilance} / {session.practice_attempts_inhibition}</li>
        <li>Device: {session.device_information ?? '—'}</li>
        <li>Refresh rate: {session.display_refresh_rate ?? '—'} Hz</li>
        <li>
          Behavioral flags:{' '}
          {scores.validity.flags.filter((f) => f.severity === 'behavioral').map((f) => f.flag_code).join(', ') ||
            'none'}
        </li>
      </ul>

      <h2>2. Overall performance</h2>
      <table>
        <thead>
          <tr>
            <th>Measure</th>
            <th>Vigilance</th>
            <th>Inhibition</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Detectability (d′)</td>
            <td>{num(scores.vigilance.dPrime)}</td>
            <td>{num(scores.inhibition.dPrime)}</td>
          </tr>
          <tr>
            <td>Omissions</td>
            <td>{pct(scores.vigilance.omissionRate)}</td>
            <td>{pct(scores.inhibition.goOmissionRate)}</td>
          </tr>
          <tr>
            <td>Commissions / false alarms</td>
            <td>{pct(scores.vigilance.falseAlarmRate)}</td>
            <td>{pct(scores.inhibition.commissionRate)}</td>
          </tr>
          <tr>
            <td>Median RT (ms)</td>
            <td>{num(scores.vigilance.rt.median, 1)}</td>
            <td>{num(scores.inhibition.rt.median, 1)}</td>
          </tr>
          <tr>
            <td>RT variability (SD)</td>
            <td>{num(scores.vigilance.rt.sd, 1)}</td>
            <td>{num(scores.inhibition.rt.sd, 1)}</td>
          </tr>
          <tr>
            <td>Response criterion (c)</td>
            <td>{num(scores.vigilance.criterion)}</td>
            <td>{num(scores.inhibition.criterion)}</td>
          </tr>
          <tr>
            <td>Block RT slope</td>
            <td>{num(scores.blockSlopes.vigilance.medianRtSlope)}</td>
            <td>{num(scores.blockSlopes.inhibition.medianRtSlope)}</td>
          </tr>
        </tbody>
      </table>

      <h2>3. Sustained attention</h2>
      <ul>
        <li>Vigilance omission rate: {pct(scores.attention.omissionRate)}</li>
        <li>Lapses &gt; 600 ms: {scores.vigilance.rt.slowOver600}</li>
        <li>Lapses &gt; median + 2.5 MAD: {scores.vigilance.rt.slowOverMedianPlus25Mad}</li>
        <li>Longest omission sequence: {scores.attention.longestOmissionSequence}</li>
        <li>RT CV: {num(scores.vigilance.rt.cv, 3)}</li>
        <li>90th percentile RT: {num(scores.vigilance.rt.p90, 1)} ms</li>
      </ul>

      <h2>4. Response inhibition</h2>
      <ul>
        <li>No-go commission rate: {pct(scores.impulsivity.commissionRate)}</li>
        <li>Premature response rate: {pct(scores.impulsivity.prematureResponseRate)}</li>
        <li>Trials with repeated responses: {scores.impulsivity.trialsWithRepeatedResponse}</li>
        <li>Post-error slowing (ms): {num(scores.postErrorSlowing, 1)}</li>
        <li>Go median RT: {num(scores.inhibition.rt.median, 1)} ms</li>
      </ul>

      <h2>5. Performance over time</h2>
      <BlockChart title="Median RT by block (vigilance)" blocks={scores.blockScores.vigilance} field="medianRt" />
      <BlockChart title="Omission rate by block (vigilance)" blocks={scores.blockScores.vigilance} field="omissionRate" />
      <BlockChart title="Commission rate by block (inhibition)" blocks={scores.blockScores.inhibition} field="commissionRate" />
      <BlockChart title="RT CV by block (vigilance)" blocks={scores.blockScores.vigilance} field="rtCv" />

      <h2>6. Raw-score appendix</h2>
      <p>
        Task version {session.task_version}. Generator {session.generator_version ?? '—'}. Scoring{' '}
        {session.scoring_version ?? '—'}. Seed {session.random_seed}. Critical stimulus{' '}
        {session.critical_stimulus_id}. Full trial-level data are available via export.
      </p>
      {audit && (
        <details>
          <summary>Scoring audit (trial-ID traceability)</summary>
          <p className="disclaimer">{audit.disclaimer}</p>
          <p>Rescore hash: {audit.rescore_hash}</p>
          <ul>
            {audit.metrics.map((m) => (
              <li key={m.metric_id}>
                <strong>{m.metric_id}</strong> = {String(m.value)} ({m.formula_id}); included{' '}
                {m.included_trial_ids.length} trials
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="row">
        <button type="button" className="btn--large" onClick={onExport}>
          Export CSV / JSON
        </button>
      </div>
    </section>
  );
}

function BlockChart({
  title,
  blocks,
  field,
}: {
  title: string;
  blocks: Array<{ blockNumber: number; medianRt: number | null; omissionRate: number | null; commissionRate: number | null; rtCv: number | null }>;
  field: 'medianRt' | 'omissionRate' | 'commissionRate' | 'rtCv';
}) {
  const values = blocks.map((b) => b[field]).filter((v): v is number => v !== null);
  const max = Math.max(...values, 1);
  return (
    <div className="chart">
      <h3>{title}</h3>
      <div className="bars">
        {blocks.map((b) => {
          const v = b[field];
          const h = v === null ? 0 : (v / max) * 100;
          return (
            <div key={b.blockNumber} className="bar-col">
              <div className="bar" style={{ height: `${h}%` }} title={String(v)} />
              <span>B{b.blockNumber}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
