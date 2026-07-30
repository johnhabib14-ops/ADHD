import {
  BLOCKS_PER_CONDITION,
  CRITICAL_PER_BLOCK,
  ISI_OPTIONS,
  MAX_CONSECUTIVE_CRITICAL,
  MAX_CONSECUTIVE_NONCRITICAL,
  TRIALS_PER_BLOCK,
  TRIALS_PER_CONDITION,
  type IsiMs,
} from '../constants.js';
import {
  assignConditionOrder,
  generateFullSessionPlans,
} from '../trial-generator/generator.js';
import {
  countCriticalByIsi,
  criticalPositionSkewed,
  violatesConsecutiveLimits,
} from '../trial-generator/constraints.js';
import type { TrialPlan } from '../schema/trial.js';

export interface GeneratorInvariantFailure {
  seed: number;
  condition: 'vigilance' | 'inhibition';
  code: string;
  detail: string;
}

export interface GeneratorValidationReport {
  sessions_requested: number;
  sessions_checked: number;
  failures: GeneratorInvariantFailure[];
  condition_order_vigilance_first: number;
  condition_order_inhibition_first: number;
  reproducibility_checks: number;
  reproducibility_failures: number;
  unique_vigilance_hashes: number;
  hash_collision_pairs: number;
  hash_collision_rate: number;
  passed: boolean;
  generated_at: string;
}

function sequenceHash(trials: TrialPlan[]): string {
  return trials.map((t) => `${t.critical ? 1 : 0}:${t.isiMs}:${t.stimulusId}`).join('|');
}

function checkCondition(
  seed: number,
  condition: 'vigilance' | 'inhibition',
  trials: TrialPlan[],
): GeneratorInvariantFailure[] {
  const failures: GeneratorInvariantFailure[] = [];
  const push = (code: string, detail: string) =>
    failures.push({ seed, condition, code, detail });

  if (trials.length !== TRIALS_PER_CONDITION) {
    push('TRIAL_COUNT', `expected ${TRIALS_PER_CONDITION}, got ${trials.length}`);
  }
  const criticalTotal = trials.filter((t) => t.critical).length;
  if (criticalTotal !== CRITICAL_PER_BLOCK * BLOCKS_PER_CONDITION) {
    push('CRITICAL_TOTAL', `expected 40, got ${criticalTotal}`);
  }

  for (let b = 1; b <= BLOCKS_PER_CONDITION; b += 1) {
    const block = trials.filter((t) => t.blockNumber === b);
    if (block.length !== TRIALS_PER_BLOCK) {
      push('BLOCK_SIZE', `block ${b} size ${block.length}`);
    }
    const crit = block.filter((t) => t.critical).length;
    if (crit !== CRITICAL_PER_BLOCK) {
      push('CRITICAL_PER_BLOCK', `block ${b} critical ${crit}`);
    }
    const slots = block.map((t) => ({ critical: t.critical, isiMs: t.isiMs }));
    if (violatesConsecutiveLimits(slots)) {
      push('CONSECUTIVE_LIMIT', `block ${b} consecutive constraint violated`);
    }
    if (criticalPositionSkewed(slots)) {
      push('POSITION_SKEW', `block ${b} critical position skewed`);
    }
    const isiCounts: Record<IsiMs, number> = { 1000: 0, 1500: 0, 2200: 0 };
    for (const t of block) isiCounts[t.isiMs] += 1;
    const isiVals = Object.values(isiCounts);
    if (Math.max(...isiVals) - Math.min(...isiVals) > 1) {
      push('ISI_BALANCE', `block ${b} ISI imbalance ${JSON.stringify(isiCounts)}`);
    }
    const byIsi = countCriticalByIsi(slots);
    const critIsi = Object.values(byIsi);
    if (Math.max(...critIsi) - Math.min(...critIsi) > 2) {
      push('CRITICAL_ISI_BALANCE', `block ${b} critical×ISI ${JSON.stringify(byIsi)}`);
    }
  }

  void MAX_CONSECUTIVE_CRITICAL;
  void MAX_CONSECUTIVE_NONCRITICAL;
  void ISI_OPTIONS;
  return failures;
}

export function validateGeneratorScale(sessionCount = 1000): GeneratorValidationReport {
  const failures: GeneratorInvariantFailure[] = [];
  const vigilanceHashes = new Map<string, number>();
  let hashCollisionPairs = 0;
  let vigFirst = 0;
  let inhFirst = 0;

  for (let seed = 0; seed < sessionCount; seed += 1) {
    const plans = generateFullSessionPlans(seed);
    failures.push(...checkCondition(seed, 'vigilance', plans.vigilance));
    failures.push(...checkCondition(seed, 'inhibition', plans.inhibition));

    const h = sequenceHash(plans.vigilance);
    const prev = vigilanceHashes.get(h);
    if (prev !== undefined) hashCollisionPairs += 1;
    else vigilanceHashes.set(h, seed);

    if (assignConditionOrder(seed) === 'vigilance_first') vigFirst += 1;
    else inhFirst += 1;
  }

  let reproducibilityFailures = 0;
  const reproSeeds = [0, 1, 7, 42, 99, 123, 256, 512, 777, 999];
  for (const seed of reproSeeds) {
    const a = generateFullSessionPlans(seed);
    const b = generateFullSessionPlans(seed);
    if (JSON.stringify(a) !== JSON.stringify(b)) reproducibilityFailures += 1;
  }
  // Extra random-ish seeds
  for (let i = 0; i < 40; i += 1) {
    const seed = (i * 97 + 13) % 10000;
    const a = generateFullSessionPlans(seed);
    const b = generateFullSessionPlans(seed);
    if (JSON.stringify(a.vigilance) !== JSON.stringify(b.vigilance)) {
      reproducibilityFailures += 1;
    }
  }

  const orderTotal = vigFirst + inhFirst;
  const orderBalanceOk =
    Math.abs(vigFirst / orderTotal - 0.5) <= 0.02 &&
    Math.abs(inhFirst / orderTotal - 0.5) <= 0.02;
  if (!orderBalanceOk) {
    failures.push({
      seed: -1,
      condition: 'vigilance',
      code: 'CONDITION_ORDER_BALANCE',
      detail: `vigilance_first=${vigFirst} inhibition_first=${inhFirst}`,
    });
  }

  const collisionRate = hashCollisionPairs / sessionCount;
  if (collisionRate >= 0.001) {
    failures.push({
      seed: -1,
      condition: 'vigilance',
      code: 'SEQUENCE_COLLISION_RATE',
      detail: `collision_rate=${collisionRate}`,
    });
  }

  if (reproducibilityFailures > 0) {
    failures.push({
      seed: -1,
      condition: 'vigilance',
      code: 'REPRODUCIBILITY',
      detail: `failures=${reproducibilityFailures}`,
    });
  }

  return {
    sessions_requested: sessionCount,
    sessions_checked: sessionCount,
    failures,
    condition_order_vigilance_first: vigFirst,
    condition_order_inhibition_first: inhFirst,
    reproducibility_checks: reproSeeds.length + 40,
    reproducibility_failures: reproducibilityFailures,
    unique_vigilance_hashes: vigilanceHashes.size,
    hash_collision_pairs: hashCollisionPairs,
    hash_collision_rate: collisionRate,
    passed: failures.length === 0,
    generated_at: new Date().toISOString(),
  };
}
