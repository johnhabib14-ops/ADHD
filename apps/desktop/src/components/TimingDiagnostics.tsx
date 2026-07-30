import { summarizeTiming, type TimingSummary } from '@dcait/core';

interface Props {
  onsetErrors: Array<number | null | undefined>;
  refreshRateHz: number | null;
  longFrameCount?: number;
}

export function TimingDiagnostics({ onsetErrors, refreshRateHz, longFrameCount = 0 }: Props) {
  const summary: TimingSummary = summarizeTiming({
    refreshRateHz,
    onsetTimingErrors: onsetErrors,
    longFrameCount,
  });
  const engFail =
    summary.engineering_pass_95_one_frame === false ||
    summary.engineering_pass_99_two_frames === false;

  return (
    <section className="panel" aria-label="Timing diagnostics">
      <span className="panel-kicker">Software timestamps only</span>
      <h2>Timing diagnostics</h2>
      <p className="disclaimer">{summary.disclaimer}</p>
      {engFail && (
        <p className="banner" role="status">
          Engineering timing targets missed on this run — record a hardware/timing issue if
          reproducible on the class laptop.
        </p>
      )}
      <div className="ma-stat-row">
        <div className="stat-tile">
          <span className="stat-tile__label">Refresh</span>
          <span className="stat-tile__value">
            {summary.refresh_rate_hz ?? '—'} Hz
          </span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile__label">Median |onset|</span>
          <span className="stat-tile__value stat-tile__value--md">
            {summary.median_abs_error?.toFixed(1) ?? '—'} ms
          </span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile__label">Within 1 frame</span>
          <span className="stat-tile__value stat-tile__value--md">{pct(summary.pct_within_one_frame)}</span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile__label">Within 2 frames</span>
          <span className="stat-tile__value stat-tile__value--md">{pct(summary.pct_within_two_frames)}</span>
        </div>
      </div>
      <ul className="ma-progress-list">
        <li>
          Frame budget ≈ {summary.frame_ms?.toFixed(2) ?? '—'} ms · trials with onset error:{' '}
          {summary.trial_count}
        </li>
        <li>
          MAD {summary.mad_abs_error?.toFixed(2) ?? '—'} · P95 {summary.p95_abs_error?.toFixed(2) ?? '—'} ·
          P99 {summary.p99_abs_error?.toFixed(2) ?? '—'} · max{' '}
          {summary.max_abs_error?.toFixed(2) ?? '—'} ms
        </li>
        <li>
          ≥95% within 1 frame: {yn(summary.engineering_pass_95_one_frame)} · ≥99% within 2 frames:{' '}
          {yn(summary.engineering_pass_99_two_frames)}
        </li>
        <li>Long-frame events: {summary.long_frame_count}</li>
      </ul>
    </section>
  );
}

function pct(v: number | null): string {
  return v === null ? '—' : `${(v * 100).toFixed(1)}%`;
}
function yn(v: boolean | null): string {
  if (v === null) return '—';
  return v ? 'PASS' : 'FAIL';
}
