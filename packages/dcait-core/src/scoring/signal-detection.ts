/** Inverse normal CDF approximation (Acklam / Peter J. Acklam rational approximation). */
export function normsInv(p: number): number {
  if (p <= 0 || p >= 1) {
    throw new Error(`normsInv probability out of range: ${p}`);
  }

  const a = [
    -3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2,
    -3.066479806614736e1, 2.506628277459239,
  ];
  const b = [
    -5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1,
    -1.328068155288572e1,
  ];
  const c = [
    -7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734,
    4.374664141464968, 2.938163982698783,
  ];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];

  const plow = 0.02425;
  const phigh = 1 - plow;

  if (p < plow) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }
  if (p > phigh) {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    return (
      -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }
  const q = p - 0.5;
  const r = q * q;
  return (
    ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
    (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
  );
}

export function adjustedHitRate(hits: number, targetTrials: number): number {
  return (hits + 0.5) / (targetTrials + 1);
}

export function adjustedFalseAlarmRate(falseAlarms: number, nontargetTrials: number): number {
  return (falseAlarms + 0.5) / (nontargetTrials + 1);
}

export function dPrime(hits: number, targets: number, falseAlarms: number, nontargets: number): number {
  const hr = adjustedHitRate(hits, targets);
  const far = adjustedFalseAlarmRate(falseAlarms, nontargets);
  return normsInv(hr) - normsInv(far);
}

export function criterionC(
  hits: number,
  targets: number,
  falseAlarms: number,
  nontargets: number,
): number {
  const hr = adjustedHitRate(hits, targets);
  const far = adjustedFalseAlarmRate(falseAlarms, nontargets);
  return -0.5 * (normsInv(hr) + normsInv(far));
}
