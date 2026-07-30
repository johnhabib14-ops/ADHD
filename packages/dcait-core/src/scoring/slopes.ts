/** Ordinary least-squares slope for y ~ a + b*x */
export function olsSlope(xs: number[], ys: number[]): number | null {
  if (xs.length !== ys.length || xs.length < 2) return null;
  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i += 1) {
    num += (xs[i] - meanX) * (ys[i] - meanY);
    den += (xs[i] - meanX) ** 2;
  }
  if (den === 0) return null;
  return num / den;
}

export interface SlopeSet {
  medianRtSlope: number | null;
  omissionSlope: number | null;
  commissionSlope: number | null;
  rtCvSlope: number | null;
}

export function computeBlockSlopes(
  blocks: Array<{
    blockNumber: number;
    medianRt: number | null;
    omissionRate: number | null;
    commissionRate: number | null;
    rtCv: number | null;
  }>,
): SlopeSet {
  const xs = blocks.map((b) => b.blockNumber);
  const pick = (key: 'medianRt' | 'omissionRate' | 'commissionRate' | 'rtCv') => {
    const paired = blocks
      .map((b, i) => ({ x: xs[i], y: b[key] }))
      .filter((p): p is { x: number; y: number } => p.y !== null && Number.isFinite(p.y));
    return olsSlope(
      paired.map((p) => p.x),
      paired.map((p) => p.y),
    );
  };
  return {
    medianRtSlope: pick('medianRt'),
    omissionSlope: pick('omissionRate'),
    commissionSlope: pick('commissionRate'),
    rtCvSlope: pick('rtCv'),
  };
}
