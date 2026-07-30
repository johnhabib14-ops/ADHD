import { describe, expect, it } from 'vitest';
import {
  dPrime,
  criterionC,
  scoreSessionWithAudit,
  median,
} from '../src/index.js';
import { baseSession, makeTrial, miniBlock } from './helpers/golden-trials.js';

/**
 * Golden fixtures: compact hand-specified trial sets with manually verified
 * expected core metrics. Full SessionScoreSummary fields that are null/derived
 * are still produced by the engine; assertions lock hand-calculated values.
 */
describe('golden scoring fixtures', () => {
  it('perfect_both: zero errors, known median RT', () => {
    const vig = miniBlock('vigilance', 1, 1, (critical) => ({
      respond: critical,
      rt: critical ? 300 : null,
    }));
    const inh = miniBlock('inhibition', 1, 1, (critical) => ({
      respond: !critical,
      rt: critical ? null : 280,
    }));
    const session = baseSession();
    const { summary } = scoreSessionWithAudit(session, [...vig, ...inh]);
    expect(summary.vigilance.omissionRate).toBe(0);
    expect(summary.vigilance.falseAlarmRate).toBe(0);
    expect(summary.vigilance.hitRate).toBe(1);
    expect(summary.inhibition.commissionRate).toBe(0);
    expect(summary.inhibition.goOmissionRate).toBe(0);
    expect(summary.vigilance.rt.median).toBe(300);
    expect(summary.inhibition.rt.median).toBe(280);
    // Hand calc: hits=2,targets=2,FA=0,nontargets=8
    expect(summary.vigilance.dPrime).toBeCloseTo(dPrime(2, 2, 0, 8), 9);
    expect(summary.vigilance.criterion).toBeCloseTo(criterionC(2, 2, 0, 8), 9);
  });

  it('no_responses: all omissions / go omissions / successful inhibitions', () => {
    const vig = miniBlock('vigilance', 1, 1, () => ({ respond: false, rt: null }));
    const inh = miniBlock('inhibition', 1, 1, () => ({ respond: false, rt: null }));
    const { summary } = scoreSessionWithAudit(baseSession(), [...vig, ...inh]);
    expect(summary.vigilance.omissionRate).toBe(1);
    expect(summary.vigilance.falseAlarmRate).toBe(0);
    expect(summary.inhibition.commissionRate).toBe(0);
    expect(summary.inhibition.goOmissionRate).toBe(1);
    expect(summary.validity.flags.some((f) => f.flag_code === 'LOW_EXPECTED_RESPONDING')).toBe(true);
  });

  it('respond_all: FA and commissions elevated', () => {
    const vig = miniBlock('vigilance', 1, 1, () => ({ respond: true, rt: 250 }));
    const inh = miniBlock('inhibition', 1, 1, () => ({ respond: true, rt: 250 }));
    const { summary } = scoreSessionWithAudit(baseSession(), [...vig, ...inh]);
    expect(summary.vigilance.hitRate).toBe(1);
    expect(summary.vigilance.falseAlarmRate).toBe(1);
    expect(summary.inhibition.commissionRate).toBe(1);
    expect(summary.inhibition.goOmissionRate).toBe(0);
  });

  it('one_omission', () => {
    let seenCritical = 0;
    const vig = miniBlock('vigilance', 1, 1, (critical) => {
      if (critical) {
        seenCritical += 1;
        if (seenCritical === 1) return { respond: false, rt: null };
      }
      return { respond: critical, rt: critical ? 300 : null };
    });
    const inh = miniBlock('inhibition', 1, 1, (c) => ({ respond: !c, rt: c ? null : 280 }));
    const { summary } = scoreSessionWithAudit(baseSession(), [...vig, ...inh]);
    expect(summary.vigilance.omissions).toBe(1);
    expect(summary.vigilance.omissionRate).toBe(0.5);
    expect(summary.vigilance.hitRate).toBe(0.5);
  });

  it('one_false_alarm', () => {
    let faDone = false;
    const vig = miniBlock('vigilance', 1, 1, (critical) => {
      if (!critical && !faDone) {
        faDone = true;
        return { respond: true, rt: 260 };
      }
      return { respond: critical, rt: critical ? 300 : null };
    });
    const inh = miniBlock('inhibition', 1, 1, (c) => ({ respond: !c, rt: c ? null : 280 }));
    const { summary } = scoreSessionWithAudit(baseSession(), [...vig, ...inh]);
    expect(summary.vigilance.falseAlarms).toBe(1);
    expect(summary.vigilance.falseAlarmRate).toBe(1 / 8);
  });

  it('one_commission', () => {
    let done = false;
    const vig = miniBlock('vigilance', 1, 1, (c) => ({ respond: c, rt: c ? 300 : null }));
    const inh = miniBlock('inhibition', 1, 1, (critical) => {
      if (critical && !done) {
        done = true;
        return { respond: true, rt: 220 };
      }
      return { respond: !critical, rt: critical ? null : 280 };
    });
    const { summary } = scoreSessionWithAudit(baseSession(), [...vig, ...inh]);
    expect(summary.inhibition.commissions).toBe(1);
    expect(summary.inhibition.commissionRate).toBe(0.5);
  });

  it('premature_burst', () => {
    const trials = [
      makeTrial({ condition: 'vigilance', trialNumber: 1, critical: true, respond: true, rt: 80 }),
      makeTrial({ condition: 'vigilance', trialNumber: 2, critical: false, respond: false, rt: null }),
      makeTrial({ condition: 'inhibition', trialNumber: 1, critical: false, respond: true, rt: 90 }),
      makeTrial({ condition: 'inhibition', trialNumber: 2, critical: true, respond: false, rt: null }),
    ];
    const { summary } = scoreSessionWithAudit(baseSession(), trials);
    expect(summary.impulsivity.prematureResponseRate).toBe(0.5);
    expect(trials.filter((t) => t.premature_response)).toHaveLength(2);
  });

  it('late_responses', () => {
    const trials = [
      makeTrial({ condition: 'vigilance', trialNumber: 1, critical: true, respond: true, rt: 950 }),
      makeTrial({ condition: 'vigilance', trialNumber: 2, critical: false, respond: false }),
    ];
    expect(trials[0].late_response).toBe(true);
    const { summary } = scoreSessionWithAudit(baseSession(), trials);
    expect(summary.vigilance.rt.count).toBe(0); // late excluded from valid hit RT
  });

  it('repeated_keypress', () => {
    const trials = [
      makeTrial({
        condition: 'inhibition',
        trialNumber: 1,
        critical: false,
        respond: true,
        rt: 300,
        repeated: 3,
      }),
      ...miniBlock('vigilance', 1, 1, (c) => ({ respond: c, rt: c ? 300 : null })),
    ];
    const { summary } = scoreSessionWithAudit(baseSession(), trials);
    expect(summary.impulsivity.trialsWithRepeatedResponse).toBe(1);
    expect(summary.impulsivity.totalRepeatedKeypresses).toBe(3);
  });

  it('extreme_sdt loglinear correction', () => {
    // Perfect discrimination mini
    const vig = miniBlock('vigilance', 1, 1, (c) => ({ respond: c, rt: c ? 300 : null }));
    const { summary } = scoreSessionWithAudit(baseSession(), [
      ...vig,
      ...miniBlock('inhibition', 1, 1, (c) => ({ respond: !c, rt: c ? null : 280 })),
    ]);
    expect(summary.vigilance.dPrime).toBeCloseTo(dPrime(2, 2, 0, 8), 9);
    // All-miss / all-FA
    const bad = miniBlock('vigilance', 1, 1, (c) => ({ respond: !c, rt: c ? null : 300 }));
    const badSummary = scoreSessionWithAudit(baseSession(), bad).summary;
    expect(badSummary.vigilance.hitRate).toBe(0);
    expect(badSummary.vigilance.falseAlarmRate).toBe(1);
    expect(badSummary.vigilance.dPrime).toBeCloseTo(dPrime(0, 2, 8, 8), 9);
  });

  it('block_rt_slowing slope positive', () => {
    const trials = [
      ...[1, 2, 3, 4].flatMap((block) =>
        miniBlock('vigilance', (block - 1) * 10 + 1, block, (c) => ({
          respond: c,
          rt: c ? 200 + block * 40 : null,
        })),
      ),
      ...miniBlock('inhibition', 1, 1, (c) => ({ respond: !c, rt: c ? null : 280 })),
    ];
    const { summary } = scoreSessionWithAudit(baseSession(), trials);
    expect(summary.blockSlopes.vigilance.medianRtSlope).toBeGreaterThan(0);
    // Hand: medians 240,280,320,360 → slope 40
    expect(summary.blockSlopes.vigilance.medianRtSlope).toBeCloseTo(40, 9);
  });

  it('isi_error_rise: more omissions at longer ISI', () => {
    const trials = [
      makeTrial({ condition: 'vigilance', trialNumber: 1, critical: true, respond: true, rt: 300, isi: 1000 }),
      makeTrial({ condition: 'vigilance', trialNumber: 2, critical: true, respond: true, rt: 300, isi: 1500 }),
      makeTrial({ condition: 'vigilance', trialNumber: 3, critical: true, respond: false, isi: 2200 }),
      makeTrial({ condition: 'vigilance', trialNumber: 4, critical: false, respond: false, isi: 1000 }),
      makeTrial({ condition: 'vigilance', trialNumber: 5, critical: false, respond: false, isi: 1500 }),
      makeTrial({ condition: 'vigilance', trialNumber: 6, critical: false, respond: false, isi: 2200 }),
      ...miniBlock('inhibition', 1, 1, (c) => ({ respond: !c, rt: c ? null : 280 })),
    ];
    const { summary } = scoreSessionWithAudit(baseSession(), trials);
    const byIsi = summary.isiScores.vigilance;
    expect(byIsi.find((x) => x.isiMs === 1000)?.omissionRate).toBe(0);
    expect(byIsi.find((x) => x.isiMs === 2200)?.omissionRate).toBe(1);
    expect(summary.isiSlopes.vigilance.omissionSlope).toBeGreaterThan(0);
  });

  it('post_error_slowing hand value 50', () => {
    const trials = [
      makeTrial({ condition: 'inhibition', trialNumber: 1, critical: true, respond: true, rt: 200 }),
      makeTrial({ condition: 'inhibition', trialNumber: 2, critical: false, respond: true, rt: 400 }),
      makeTrial({ condition: 'inhibition', trialNumber: 3, critical: true, respond: false }),
      makeTrial({ condition: 'inhibition', trialNumber: 4, critical: false, respond: true, rt: 350 }),
      ...miniBlock('vigilance', 1, 1, (c) => ({ respond: c, rt: c ? 300 : null })),
    ];
    const { summary } = scoreSessionWithAudit(baseSession(), trials);
    expect(summary.postErrorSlowing).toBe(50);
    expect(median([400])! - median([350])!).toBe(50);
  });

  it('too_few_valid_rt flags behavioral validity', () => {
    const trials = [
      makeTrial({ condition: 'vigilance', trialNumber: 1, critical: true, respond: true, rt: 300 }),
      makeTrial({ condition: 'vigilance', trialNumber: 2, critical: false, respond: false }),
      makeTrial({ condition: 'inhibition', trialNumber: 1, critical: false, respond: true, rt: 280 }),
      makeTrial({ condition: 'inhibition', trialNumber: 2, critical: true, respond: false }),
    ];
    const { summary } = scoreSessionWithAudit(baseSession(), trials);
    expect(summary.validity.flags.some((f) => f.flag_code === 'TOO_FEW_VALID_RT')).toBe(true);
    expect(summary.validity.flags.some((f) => f.flag_code === 'INCOMPLETE_SESSION')).toBe(true);
  });
});
