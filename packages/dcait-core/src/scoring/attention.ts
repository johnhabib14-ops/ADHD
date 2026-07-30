import type { TrialRecord } from '../schema/trial.js';

export function longestOmissionSequence(trials: TrialRecord[]): number {
  let longest = 0;
  let run = 0;
  for (const t of trials) {
    if (t.response_classification === 'omission' || t.response_classification === 'go_omission') {
      run += 1;
      longest = Math.max(longest, run);
    } else {
      run = 0;
    }
  }
  return longest;
}

export function blocksWithOmission(trials: TrialRecord[]): number {
  const blocks = new Set<number>();
  for (const t of trials) {
    if (t.response_classification === 'omission' || t.response_classification === 'go_omission') {
      blocks.add(t.block_number);
    }
  }
  return blocks.size;
}

export interface AttentionScores {
  omissionRate: number | null;
  falseAlarmRate: number | null;
  hitRate: number | null;
  longestOmissionSequence: number;
  blocksWithOmission: number;
}

export function computeVigilanceAttention(trials: TrialRecord[]): AttentionScores {
  const vig = trials.filter((t) => !t.is_practice && t.condition === 'vigilance');
  const targets = vig.filter((t) => t.critical_stimulus);
  const nontargets = vig.filter((t) => !t.critical_stimulus);
  const hits = targets.filter((t) => t.response_classification === 'hit').length;
  const omissions = targets.filter((t) => t.response_classification === 'omission').length;
  const fas = nontargets.filter((t) => t.response_classification === 'false_alarm').length;

  return {
    omissionRate: targets.length ? omissions / targets.length : null,
    falseAlarmRate: nontargets.length ? fas / nontargets.length : null,
    hitRate: targets.length ? hits / targets.length : null,
    longestOmissionSequence: longestOmissionSequence(vig),
    blocksWithOmission: blocksWithOmission(vig),
  };
}
