import { median } from './reaction-time.js';
import type { TrialRecord } from '../schema/trial.js';
import { VALID_RT_MAX_MS, VALID_RT_MIN_MS } from '../constants.js';

function isValidGoRt(trial: TrialRecord): boolean {
  if (!trial.response_made || trial.reaction_time_ms === null) return false;
  if (trial.critical_stimulus) return false;
  const rt = trial.reaction_time_ms;
  return rt >= VALID_RT_MIN_MS && rt <= VALID_RT_MAX_MS;
}

/**
 * Post-error slowing for inhibition condition:
 * median go RT after commission minus median go RT after successful inhibition.
 */
export function postErrorSlowing(trials: TrialRecord[]): number | null {
  const scored = trials
    .filter((t) => !t.is_practice && t.condition === 'inhibition')
    .sort((a, b) => a.trial_number - b.trial_number);

  const afterCommission: number[] = [];
  const afterSuccess: number[] = [];

  for (let i = 0; i < scored.length - 1; i += 1) {
    const cur = scored[i];
    const next = scored[i + 1];
    if (!isValidGoRt(next)) continue;
    if (cur.response_classification === 'no_go_commission') {
      afterCommission.push(next.reaction_time_ms!);
    } else if (cur.response_classification === 'successful_inhibition') {
      afterSuccess.push(next.reaction_time_ms!);
    }
  }

  const medC = median(afterCommission);
  const medS = median(afterSuccess);
  if (medC === null || medS === null) return null;
  return medC - medS;
}
