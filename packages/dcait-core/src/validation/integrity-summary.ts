import { generateFullSessionPlans } from '../trial-generator/generator.js';
import { reconcileExports, type ReconcileResult } from './reconcile-exports.js';
import { scoreSessionWithAudit } from '../scoring/session-score.js';
import { buildJsonArchive } from '../export/json-archive.js';
import { toCsv } from '../export/csv.js';
import { trialKey } from '../scoring/audit-types.js';
import type { SessionMeta, TrialRecord } from '../schema/trial.js';
import type { ScoringAudit } from '../scoring/audit-types.js';
import type { SessionScoreSummary } from '../scoring/session-score.js';

export interface IntegritySummary {
  expected_scored_trials: number;
  observed_scored_trials: number;
  missing_trial_keys: string[];
  duplicate_trial_keys: string[];
  counts_by_condition_block: Record<string, number>;
  seed_reconstruction_ok: boolean;
  seed_reconstruction_detail: string;
  reconciliation: ReconcileResult;
  hard_failure: boolean;
  failure_reasons: string[];
}

function expectedKeys(sessionId: string, seed: number): string[] {
  const plans = generateFullSessionPlans(seed);
  const keys: string[] = [];
  for (const t of plans.vigilance) {
    keys.push(`${sessionId}|vigilance|s|${t.trialNumber}`);
  }
  for (const t of plans.inhibition) {
    keys.push(`${sessionId}|inhibition|s|${t.trialNumber}`);
  }
  return keys;
}

export function buildIntegritySummary(options: {
  session: SessionMeta;
  trials: TrialRecord[];
  scores: SessionScoreSummary;
  audit?: ScoringAudit;
  expectedScoredTrials?: number;
}): IntegritySummary {
  const expectedN = options.expectedScoredTrials ?? 400;
  const scored = options.trials.filter((t) => !t.is_practice);
  const keyCounts = new Map<string, number>();
  for (const t of scored) {
    const k = trialKey(t);
    keyCounts.set(k, (keyCounts.get(k) ?? 0) + 1);
  }
  const duplicate_trial_keys = [...keyCounts.entries()]
    .filter(([, c]) => c > 1)
    .map(([k]) => k);

  const expected = new Set(expectedKeys(options.session.session_id, options.session.random_seed));
  const observed = new Set(keyCounts.keys());
  const missing_trial_keys = [...expected].filter((k) => !observed.has(k));

  const counts_by_condition_block: Record<string, number> = {};
  for (const t of scored) {
    const k = `${t.condition}:b${t.block_number}`;
    counts_by_condition_block[k] = (counts_by_condition_block[k] ?? 0) + 1;
  }

  // Seed reconstruction: compare stimulus sequence for each condition
  const plans = generateFullSessionPlans(options.session.random_seed);
  let seedOk = true;
  let seedDetail = 'stimulus sequence matches regenerated plan';
  for (const condition of ['vigilance', 'inhibition'] as const) {
    const planned = plans[condition];
    const actual = scored
      .filter((t) => t.condition === condition)
      .sort((a, b) => a.trial_number - b.trial_number);
    if (actual.length === planned.length) {
      for (let i = 0; i < planned.length; i += 1) {
        if (
          actual[i].stimulus_id !== planned[i].stimulusId ||
          actual[i].critical_stimulus !== planned[i].critical ||
          actual[i].interstimulus_interval !== planned[i].isiMs
        ) {
          seedOk = false;
          seedDetail = `Mismatch at ${condition} trial ${planned[i].trialNumber}`;
          break;
        }
      }
    } else if (actual.length > 0 && actual.length < planned.length) {
      // Incomplete session — check prefix
      for (let i = 0; i < actual.length; i += 1) {
        const p = planned.find((x) => x.trialNumber === actual[i].trial_number);
        if (
          !p ||
          actual[i].stimulus_id !== p.stimulusId ||
          actual[i].critical_stimulus !== p.critical
        ) {
          seedOk = false;
          seedDetail = `Prefix mismatch at ${condition} trial ${actual[i].trial_number}`;
          break;
        }
      }
      if (seedOk) seedDetail = `Partial session: ${actual.length}/${planned.length} ${condition} trials match plan prefix`;
    } else if (actual.length === 0) {
      seedDetail = 'No scored trials to compare';
    } else {
      seedOk = false;
      seedDetail = `${condition}: observed ${actual.length}, expected ${planned.length}`;
    }
    if (!seedOk) break;
  }

  const archive = buildJsonArchive(
    options.session,
    options.trials,
    options.scores,
    [],
    options.audit,
  );
  const trialCsv = toCsv(scored as unknown as Array<Record<string, unknown>>);
  const reconciliation = reconcileExports({
    sqliteTrials: options.trials,
    archive,
    trialCsv,
    session: options.session,
    reportScores: options.scores,
  });

  const failure_reasons: string[] = [];
  if (scored.length === expectedN && missing_trial_keys.length) {
    failure_reasons.push(`Missing ${missing_trial_keys.length} expected trial keys`);
  }
  if (scored.length > expectedN) {
    failure_reasons.push(`Expected ${expectedN} scored trials, observed ${scored.length}`);
  }
  if (scored.length === expectedN && expected.size !== expectedN) {
    failure_reasons.push(`Seed plan size ${expected.size} does not match expected ${expectedN}`);
  }
  if (duplicate_trial_keys.length) {
    failure_reasons.push(`Duplicate trial keys: ${duplicate_trial_keys.length}`);
  }
  if (scored.length === expectedN && !seedOk) {
    failure_reasons.push(`Seed reconstruction failed: ${seedDetail}`);
  }
  if (!reconciliation.ok) {
    failure_reasons.push(`Export reconciliation failed (${reconciliation.mismatches.length} mismatches)`);
  }
  if (scored.length === expectedN) {
    for (const condition of ['vigilance', 'inhibition']) {
      for (let b = 1; b <= 4; b += 1) {
        const n = counts_by_condition_block[`${condition}:b${b}`] ?? 0;
        if (n !== 50) {
          failure_reasons.push(`${condition} block ${b} has ${n} trials (expected 50)`);
        }
      }
    }
  }

  return {
    expected_scored_trials: expectedN,
    observed_scored_trials: scored.length,
    missing_trial_keys: scored.length === expectedN ? missing_trial_keys : [],
    duplicate_trial_keys,
    counts_by_condition_block,
    seed_reconstruction_ok: seedOk,
    seed_reconstruction_detail: seedDetail,
    reconciliation,
    hard_failure: failure_reasons.length > 0,
    failure_reasons,
  };
}

/** Re-export for callers that also need audit in one step */
export function integrityFromSession(
  session: SessionMeta,
  trials: TrialRecord[],
): { scores: SessionScoreSummary; audit: ScoringAudit; integrity: IntegritySummary } {
  const { summary, audit } = scoreSessionWithAudit(session, trials);
  const integrity = buildIntegritySummary({
    session,
    trials,
    scores: summary,
    audit,
  });
  return { scores: summary, audit, integrity };
}
