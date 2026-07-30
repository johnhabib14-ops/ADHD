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

  return (
    <section className="panel">
      <h2>Timing diagnostics (software timestamps only)</h2>
      <p className="disclaimer">{summary.disclaimer}</p>
      <ul>
        <li>Refresh rate: {summary.refresh_rate_hz ?? '—'} Hz (frame ≈ {summary.frame_ms?.toFixed(2) ?? '—'} ms)</li>
        <li>Trials with onset error: {summary.trial_count}</li>
        <li>Median \|onset error\|: {summary.median_abs_error?.toFixed(2) ?? '—'} ms</li>
        <li>MAD: {summary.mad_abs_error?.toFixed(2) ?? '—'} ms</li>
        <li>P95 / P99 / max: {summary.p95_abs_error?.toFixed(2) ?? '—'} / {summary.p99_abs_error?.toFixed(2) ?? '—'} / {summary.max_abs_error?.toFixed(2) ?? '—'} ms</li>
        <li>Within 1 frame: {pct(summary.pct_within_one_frame)} (pass≥95%: {yn(summary.engineering_pass_95_one_frame)})</li>
        <li>Within 2 frames: {pct(summary.pct_within_two_frames)} (pass≥99%: {yn(summary.engineering_pass_99_two_frames)})</li>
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
