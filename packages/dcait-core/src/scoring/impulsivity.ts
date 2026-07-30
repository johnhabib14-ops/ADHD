import type { TrialRecord } from '../schema/trial.js';

export interface ImpulsivityScores {
  commissionRate: number | null;
  prematureResponseRate: number | null;
  goOmissionRate: number | null;
  trialsWithRepeatedResponse: number;
  repeatedResponseTrialRate: number | null;
  totalRepeatedKeypresses: number;
  longestRepeatedResponseSequence: number;
  keypressBurstCount: number;
}

export function computeImpulsivityScores(trials: TrialRecord[]): ImpulsivityScores {
  const inhib = trials.filter((t) => !t.is_practice && t.condition === 'inhibition');
  const noGo = inhib.filter((t) => t.critical_stimulus);
  const go = inhib.filter((t) => !t.critical_stimulus);
  const commissions = noGo.filter((t) => t.response_classification === 'no_go_commission').length;
  const goOmissions = go.filter((t) => t.response_classification === 'go_omission').length;

  const allScored = trials.filter((t) => !t.is_practice);
  const premature = allScored.filter((t) => t.premature_response).length;
  const withRepeat = allScored.filter((t) => t.repeated_response);
  const totalRepeats = allScored.reduce((acc, t) => acc + Math.max(0, t.repeated_response_count), 0);

  let longestBurst = 0;
  let bursts = 0;
  let run = 0;
  for (const t of allScored) {
    if (t.repeated_response) {
      run += 1;
      longestBurst = Math.max(longestBurst, run);
      if (run === 1) bursts += 1;
    } else {
      run = 0;
    }
  }

  return {
    commissionRate: noGo.length ? commissions / noGo.length : null,
    prematureResponseRate: allScored.length ? premature / allScored.length : null,
    goOmissionRate: go.length ? goOmissions / go.length : null,
    trialsWithRepeatedResponse: withRepeat.length,
    repeatedResponseTrialRate: allScored.length ? withRepeat.length / allScored.length : null,
    totalRepeatedKeypresses: totalRepeats,
    longestRepeatedResponseSequence: longestBurst,
    keypressBurstCount: bursts,
  };
}
