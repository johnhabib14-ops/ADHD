import { describe, expect, it } from 'vitest';
import { classifyTrial, classifyReactionTimeBounds } from '../src/scoring/classify.js';
import {
  adjustedFalseAlarmRate,
  adjustedHitRate,
  criterionC,
  dPrime,
} from '../src/scoring/signal-detection.js';
import { median, summarizeReactionTimes } from '../src/scoring/reaction-time.js';
import { olsSlope } from '../src/scoring/slopes.js';
import fixtures from './fixtures/scoring-manual.json';

describe('classification', () => {
  it('classifies vigilance outcomes', () => {
    expect(
      classifyTrial({
        condition: 'vigilance',
        critical: true,
        expectedResponse: true,
        responseMade: true,
        reactionTimeMs: 300,
      }).classification,
    ).toBe('hit');
    expect(
      classifyTrial({
        condition: 'vigilance',
        critical: true,
        expectedResponse: true,
        responseMade: false,
        reactionTimeMs: null,
      }).classification,
    ).toBe('omission');
    expect(
      classifyTrial({
        condition: 'vigilance',
        critical: false,
        expectedResponse: false,
        responseMade: true,
        reactionTimeMs: 250,
      }).classification,
    ).toBe('false_alarm');
    expect(
      classifyTrial({
        condition: 'vigilance',
        critical: false,
        expectedResponse: false,
        responseMade: false,
        reactionTimeMs: null,
      }).classification,
    ).toBe('correct_rejection');
  });

  it('classifies inhibition outcomes', () => {
    expect(
      classifyTrial({
        condition: 'inhibition',
        critical: false,
        expectedResponse: true,
        responseMade: true,
        reactionTimeMs: 280,
      }).classification,
    ).toBe('go_hit');
    expect(
      classifyTrial({
        condition: 'inhibition',
        critical: true,
        expectedResponse: false,
        responseMade: true,
        reactionTimeMs: 220,
      }).classification,
    ).toBe('no_go_commission');
    expect(
      classifyTrial({
        condition: 'inhibition',
        critical: true,
        expectedResponse: false,
        responseMade: false,
        reactionTimeMs: null,
      }).classification,
    ).toBe('successful_inhibition');
  });

  it('marks premature and late bounds', () => {
    expect(classifyReactionTimeBounds(100).premature).toBe(true);
    expect(classifyReactionTimeBounds(500).validWindow).toBe(true);
    expect(classifyReactionTimeBounds(950).late).toBe(true);
  });
});

describe('signal detection', () => {
  it('applies loglinear correction', () => {
    const f = fixtures.extremeRates;
    expect(adjustedHitRate(f.hits, f.targets)).toBeCloseTo(f.adjustedHitRate, 10);
    expect(adjustedFalseAlarmRate(f.falseAlarms, f.nontargets)).toBeCloseTo(
      f.adjustedFalseAlarmRate,
      10,
    );
  });

  it('computes d-prime and criterion near manual fixture', () => {
    const f = fixtures.dPrime;
    const d = dPrime(f.hits, f.targets, f.falseAlarms, f.nontargets);
    const c = criterionC(f.hits, f.targets, f.falseAlarms, f.nontargets);
    expect(d).toBeGreaterThan(2.5);
    expect(d).toBeLessThan(3.2);
    expect(c).toBeGreaterThan(0.1);
    expect(c).toBeLessThan(0.6);
  });
});

describe('reaction time and slopes', () => {
  it('computes median from fixture', () => {
    expect(median(fixtures.median.values)).toBe(fixtures.median.median);
  });

  it('computes OLS slope from fixture', () => {
    expect(olsSlope(fixtures.olsSlope.xs, fixtures.olsSlope.ys)).toBe(fixtures.olsSlope.slope);
  });

  it('summarizes RT variability', () => {
    const s = summarizeReactionTimes([200, 220, 240, 260, 800]);
    expect(s.median).toBe(240);
    expect(s.slowOver600).toBe(1);
    expect(s.p90).not.toBeNull();
  });
});
