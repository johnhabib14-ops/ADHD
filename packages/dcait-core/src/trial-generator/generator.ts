import {
  BLOCKS_PER_CONDITION,
  CRITICAL_PER_BLOCK,
  ISI_OPTIONS,
  NONCRITICAL_PER_BLOCK,
  PRACTICE_TRIALS,
  TRIALS_PER_BLOCK,
  type IsiMs,
} from '../constants.js';
import type { Condition, TrialPlan } from '../schema/trial.js';
import { getDistractors, getStimulusById, resolveCriticalStimulusId } from '../stimuli/catalog.js';
import {
  countCriticalByIsi,
  criticalPositionSkewed,
  type SequenceSlot,
  violatesConsecutiveLimits,
} from './constraints.js';
import { createRng, deriveSeed, pickIndex, shuffleInPlace } from './seed.js';

export interface GenerateOptions {
  seed: number;
  condition: Condition;
  criticalStimulusId?: string;
  practice?: boolean;
}

function buildIsiPool(count: number): IsiMs[] {
  const base = Math.floor(count / ISI_OPTIONS.length);
  let remainder = count % ISI_OPTIONS.length;
  const pool: IsiMs[] = [];
  for (const isi of ISI_OPTIONS) {
    for (let i = 0; i < base; i += 1) pool.push(isi);
  }
  // Prefer spreading remainder starting from middle ISI for mild balance
  const order: IsiMs[] = [1500, 1000, 2200];
  for (const isi of order) {
    if (remainder <= 0) break;
    pool.push(isi);
    remainder -= 1;
  }
  return pool;
}

function assignCriticalIsiBalanced(criticalCount: number, rng: () => number): IsiMs[] {
  const assigned: IsiMs[] = [];
  const targetPer = Math.floor(criticalCount / ISI_OPTIONS.length);
  let rem = criticalCount % ISI_OPTIONS.length;
  for (const isi of ISI_OPTIONS) {
    for (let i = 0; i < targetPer; i += 1) assigned.push(isi);
  }
  const remOrder = [...ISI_OPTIONS];
  shuffleInPlace(remOrder, rng);
  for (let i = 0; i < rem; i += 1) assigned.push(remOrder[i]);
  shuffleInPlace(assigned, rng);
  return assigned;
}

function tryBuildBlockSlots(rng: () => number, maxAttempts = 500): SequenceSlot[] | null {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const isiPool = buildIsiPool(TRIALS_PER_BLOCK);
    shuffleInPlace(isiPool, rng);

    const criticalIsis = assignCriticalIsiBalanced(CRITICAL_PER_BLOCK, rng);
    const criticalFlags = [
      ...Array(CRITICAL_PER_BLOCK).fill(true),
      ...Array(NONCRITICAL_PER_BLOCK).fill(false),
    ] as boolean[];
    shuffleInPlace(criticalFlags, rng);

    // Place critical ISIs onto critical positions
    let critIdx = 0;
    const slots: SequenceSlot[] = criticalFlags.map((critical, i) => {
      if (critical) {
        const isi = criticalIsis[critIdx];
        critIdx += 1;
        return { critical, isiMs: isi };
      }
      return { critical, isiMs: isiPool[i] };
    });

    // Re-balance noncritical ISIs so overall ISI counts stay even
    const isiCounts: Record<IsiMs, number> = { 1000: 0, 1500: 0, 2200: 0 };
    for (const s of slots) isiCounts[s.isiMs] += 1;
    const target = buildIsiPool(TRIALS_PER_BLOCK);
    const targetCounts: Record<IsiMs, number> = { 1000: 0, 1500: 0, 2200: 0 };
    for (const isi of target) targetCounts[isi] += 1;

    // Fix noncritical ISI assignment from remaining quotas
    const remaining: IsiMs[] = [];
    for (const isi of ISI_OPTIONS) {
      const need = targetCounts[isi] - slots.filter((s) => s.critical && s.isiMs === isi).length;
      for (let i = 0; i < need; i += 1) remaining.push(isi);
    }
    shuffleInPlace(remaining, rng);
    let r = 0;
    for (const slot of slots) {
      if (!slot.critical) {
        slot.isiMs = remaining[r];
        r += 1;
      }
    }

    if (violatesConsecutiveLimits(slots)) continue;
    if (criticalPositionSkewed(slots)) continue;

    const byIsi = countCriticalByIsi(slots);
    const values = Object.values(byIsi);
    if (Math.max(...values) - Math.min(...values) > 2) continue;

    return slots;
  }
  return null;
}

function expectedResponse(condition: Condition, critical: boolean): boolean {
  if (condition === 'vigilance') return critical;
  return !critical;
}

function materializeTrials(
  slots: SequenceSlot[],
  condition: Condition,
  criticalStimulusId: string,
  rng: () => number,
  blockNumber: number,
  trialNumberOffset: number,
): TrialPlan[] {
  const critical = getStimulusById(criticalStimulusId);
  const distractors = getDistractors(criticalStimulusId);
  return slots.map((slot, i) => {
    const stim = slot.critical
      ? critical
      : distractors[pickIndex(rng, distractors.length)];
    return {
      trialNumber: trialNumberOffset + i + 1,
      blockNumber,
      trialNumberWithinBlock: i + 1,
      stimulusId: stim.id,
      stimulusShape: stim.shape,
      stimulusInternalFeature: stim.internalFeature,
      critical: slot.critical,
      isiMs: slot.isiMs,
      expectedResponse: expectedResponse(condition, slot.critical),
      trialType: slot.critical ? 'critical' : 'noncritical',
    };
  });
}

export function generateConditionTrials(options: GenerateOptions): TrialPlan[] {
  const criticalStimulusId = resolveCriticalStimulusId(options.criticalStimulusId);
  const rng = createRng(options.seed);
  const trials: TrialPlan[] = [];

  for (let block = 1; block <= BLOCKS_PER_CONDITION; block += 1) {
    const slots = tryBuildBlockSlots(rng);
    if (!slots) {
      throw new Error(`Failed to generate valid trial sequence for block ${block}`);
    }
    const offset = (block - 1) * TRIALS_PER_BLOCK;
    trials.push(
      ...materializeTrials(slots, options.condition, criticalStimulusId, rng, block, offset),
    );
  }

  return trials;
}

export function generatePracticeTrials(options: GenerateOptions): TrialPlan[] {
  const criticalStimulusId = resolveCriticalStimulusId(options.criticalStimulusId);
  const rng = createRng(deriveSeed(options.seed, options.condition === 'vigilance' ? 0x51a7 : 0x1b11));
  const critical = getStimulusById(criticalStimulusId);
  const distractors = getDistractors(criticalStimulusId);

  // Ensure at least one critical and one noncritical
  const plans: TrialPlan[] = [];
  const pattern = [
    false, false, true, false, false, false, true, false, false, true, false, false,
  ];
  for (let i = 0; i < PRACTICE_TRIALS; i += 1) {
    const isCritical = pattern[i] ?? false;
    const stim = isCritical ? critical : distractors[pickIndex(rng, distractors.length)];
    const isi = ISI_OPTIONS[i % ISI_OPTIONS.length];
    plans.push({
      trialNumber: i + 1,
      blockNumber: 0,
      trialNumberWithinBlock: i + 1,
      stimulusId: stim.id,
      stimulusShape: stim.shape,
      stimulusInternalFeature: stim.internalFeature,
      critical: isCritical,
      isiMs: isi,
      expectedResponse: expectedResponse(options.condition, isCritical),
      trialType: isCritical ? 'critical' : 'noncritical',
    });
  }
  return plans;
}

export function generateFullSessionPlans(seed: number, criticalStimulusId?: string) {
  return {
    vigilance: generateConditionTrials({ seed, condition: 'vigilance', criticalStimulusId }),
    inhibition: generateConditionTrials({
      seed: deriveSeed(seed, 0x0dc41),
      condition: 'inhibition',
      criticalStimulusId,
    }),
    vigilancePractice: generatePracticeTrials({ seed, condition: 'vigilance', criticalStimulusId }),
    inhibitionPractice: generatePracticeTrials({ seed, condition: 'inhibition', criticalStimulusId }),
  };
}

export function assignConditionOrder(sessionSequence: number): 'vigilance_first' | 'inhibition_first' {
  return sessionSequence % 2 === 0 ? 'vigilance_first' : 'inhibition_first';
}
