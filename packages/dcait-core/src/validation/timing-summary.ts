import { median, medianAbsoluteDeviation, percentile } from '../scoring/reaction-time.js';

export interface TrialTimingDiagnostics {
  frame_interval_ms?: number | null;
  long_frame?: boolean;
  dropped_frame_indicator?: boolean;
}

export interface TimingSummary {
  refresh_rate_hz: number | null;
  frame_ms: number | null;
  trial_count: number;
  onset_error_abs: number[];
  median_abs_error: number | null;
  mad_abs_error: number | null;
  p95_abs_error: number | null;
  p99_abs_error: number | null;
  max_abs_error: number | null;
  pct_within_one_frame: number | null;
  pct_within_two_frames: number | null;
  long_frame_count: number;
  engineering_pass_95_one_frame: boolean | null;
  engineering_pass_99_two_frames: boolean | null;
  software_timestamps_only: true;
  disclaimer: string;
}

export function summarizeTiming(options: {
  refreshRateHz: number | null;
  onsetTimingErrors: Array<number | null | undefined>;
  longFrameCount?: number;
}): TimingSummary {
  const frameMs = options.refreshRateHz && options.refreshRateHz > 0 ? 1000 / options.refreshRateHz : null;
  const abs = options.onsetTimingErrors
    .filter((e): e is number => typeof e === 'number' && Number.isFinite(e))
    .map((e) => Math.abs(e));

  const within = (nFrames: number) => {
    if (frameMs === null || abs.length === 0) return null;
    const limit = frameMs * nFrames;
    return abs.filter((e) => e <= limit).length / abs.length;
  };

  const pct1 = within(1);
  const pct2 = within(2);

  return {
    refresh_rate_hz: options.refreshRateHz,
    frame_ms: frameMs,
    trial_count: abs.length,
    onset_error_abs: abs,
    median_abs_error: median(abs),
    mad_abs_error: medianAbsoluteDeviation(abs),
    p95_abs_error: percentile(abs, 95),
    p99_abs_error: percentile(abs, 99),
    max_abs_error: abs.length ? Math.max(...abs) : null,
    pct_within_one_frame: pct1,
    pct_within_two_frames: pct2,
    long_frame_count: options.longFrameCount ?? 0,
    engineering_pass_95_one_frame: pct1 === null ? null : pct1 >= 0.95,
    engineering_pass_99_two_frames: pct2 === null ? null : pct2 >= 0.99,
    software_timestamps_only: true,
    disclaimer:
      'Software timestamps only. Percent within N refresh intervals does not prove physical display latency.',
  };
}
