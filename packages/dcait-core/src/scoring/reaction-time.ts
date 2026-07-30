import { LAPSE_RT_MS } from '../constants.js';

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function standardDeviation(values: number[]): number | null {
  if (values.length < 2) return null;
  const m = mean(values)!;
  const variance = values.reduce((acc, v) => acc + (v - m) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

export function medianAbsoluteDeviation(values: number[]): number | null {
  const med = median(values);
  if (med === null) return null;
  const deviations = values.map((v) => Math.abs(v - med));
  return median(deviations);
}

export function coefficientOfVariation(values: number[]): number | null {
  const m = mean(values);
  const sd = standardDeviation(values);
  if (m === null || sd === null || m === 0) return null;
  return sd / m;
}

export function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  const w = idx - lo;
  return sorted[lo] * (1 - w) + sorted[hi] * w;
}

export interface RtSummary {
  median: number | null;
  mean: number | null;
  sd: number | null;
  mad: number | null;
  cv: number | null;
  p90: number | null;
  count: number;
  slowOver600: number;
  slowOverMedianPlus25Mad: number;
}

export function summarizeReactionTimes(values: number[]): RtSummary {
  const med = median(values);
  const mad = medianAbsoluteDeviation(values);
  const threshold =
    med !== null && mad !== null ? med + 2.5 * mad : Number.POSITIVE_INFINITY;
  return {
    median: med,
    mean: mean(values),
    sd: standardDeviation(values),
    mad,
    cv: coefficientOfVariation(values),
    p90: percentile(values, 90),
    count: values.length,
    slowOver600: values.filter((v) => v > LAPSE_RT_MS).length,
    slowOverMedianPlus25Mad: values.filter((v) => v > threshold).length,
  };
}
