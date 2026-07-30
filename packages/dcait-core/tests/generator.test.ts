import { describe, expect, it } from 'vitest';
import {
  CRITICAL_PER_BLOCK,
  TRIALS_PER_BLOCK,
  TRIALS_PER_CONDITION,
} from '../src/constants.js';
import {
  assignConditionOrder,
  generateConditionTrials,
  generatePracticeTrials,
} from '../src/trial-generator/generator.js';
import { violatesConsecutiveLimits } from '../src/trial-generator/constraints.js';

describe('trial generator', () => {
  it('produces 200 trials with 4x50 structure and 20% critical', () => {
    const trials = generateConditionTrials({ seed: 42, condition: 'vigilance' });
    expect(trials).toHaveLength(TRIALS_PER_CONDITION);
    for (let b = 1; b <= 4; b += 1) {
      const block = trials.filter((t) => t.blockNumber === b);
      expect(block).toHaveLength(TRIALS_PER_BLOCK);
      expect(block.filter((t) => t.critical)).toHaveLength(CRITICAL_PER_BLOCK);
    }
  });

  it('balances ISIs approximately within each block', () => {
    const trials = generateConditionTrials({ seed: 99, condition: 'inhibition' });
    for (let b = 1; b <= 4; b += 1) {
      const block = trials.filter((t) => t.blockNumber === b);
      const counts = { 1000: 0, 1500: 0, 2200: 0 } as Record<number, number>;
      for (const t of block) counts[t.isiMs] += 1;
      const values = Object.values(counts);
      expect(Math.max(...values) - Math.min(...values)).toBeLessThanOrEqual(1);
    }
  });

  it('respects consecutive critical/noncritical limits', () => {
    const trials = generateConditionTrials({ seed: 7, condition: 'vigilance' });
    for (let b = 1; b <= 4; b += 1) {
      const block = trials.filter((t) => t.blockNumber === b);
      expect(
        violatesConsecutiveLimits(block.map((t) => ({ critical: t.critical, isiMs: t.isiMs }))),
      ).toBe(false);
    }
  });

  it('is reproducible for the same seed', () => {
    const a = generateConditionTrials({ seed: 12345, condition: 'vigilance' });
    const b = generateConditionTrials({ seed: 12345, condition: 'vigilance' });
    expect(a).toEqual(b);
  });

  it('differs across seeds', () => {
    const a = generateConditionTrials({ seed: 1, condition: 'vigilance' });
    const b = generateConditionTrials({ seed: 2, condition: 'vigilance' });
    expect(a.map((t) => t.stimulusId).join()).not.toEqual(b.map((t) => t.stimulusId).join());
  });

  it('sets expectedResponse by condition', () => {
    const vig = generateConditionTrials({ seed: 3, condition: 'vigilance' });
    const inh = generateConditionTrials({ seed: 3, condition: 'inhibition' });
    for (const t of vig) {
      expect(t.expectedResponse).toBe(t.critical);
    }
    for (const t of inh) {
      expect(t.expectedResponse).toBe(!t.critical);
    }
  });

  it('generates 12 practice trials with both trial types', () => {
    const p = generatePracticeTrials({ seed: 5, condition: 'vigilance' });
    expect(p).toHaveLength(12);
    expect(p.some((t) => t.critical)).toBe(true);
    expect(p.some((t) => !t.critical)).toBe(true);
  });

  it('counterbalances condition order by session sequence', () => {
    expect(assignConditionOrder(0)).toBe('vigilance_first');
    expect(assignConditionOrder(1)).toBe('inhibition_first');
  });
});
