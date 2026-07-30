import { describe, expect, it } from 'vitest';
import { generateConditionTrials, generateFullSessionPlans } from '../src/trial-generator/generator.js';

describe('interrupted-session recovery', () => {
  it('regenerates the same remaining plan from the saved seed', () => {
    const seed = 424242;
    const original = generateFullSessionPlans(seed);
    const regenerated = generateFullSessionPlans(seed);
    expect(regenerated.vigilance).toEqual(original.vigilance);
    expect(regenerated.inhibition).toEqual(original.inhibition);

    // Simulate completed blocks 1-2; remaining blocks must match original
    const remaining = regenerated.vigilance.filter((t) => t.blockNumber >= 3);
    expect(remaining).toEqual(original.vigilance.filter((t) => t.blockNumber >= 3));
    expect(remaining).toHaveLength(100);
  });

  it('keeps condition sequences independent but deterministic', () => {
    const a = generateConditionTrials({ seed: 9, condition: 'vigilance' });
    const b = generateConditionTrials({ seed: 9 ^ 0x0dc41, condition: 'inhibition' });
    expect(a).not.toEqual(b);
    expect(generateConditionTrials({ seed: 9 ^ 0x0dc41, condition: 'inhibition' })).toEqual(b);
  });
});
