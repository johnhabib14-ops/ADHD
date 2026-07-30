import { describe, expect, it } from 'vitest';
import {
  buildIntegritySummary,
  computeAcceptanceOverallStatus,
  createBuildIdentity,
  detectVersionDrift,
  isFormalAcceptanceAllowed,
  HARDWARE_ACCEPTANCE_CATEGORIES,
} from '../src/index.js';
import { baseSession, miniBlock } from './helpers/golden-trials.js';
import { scoreSessionWithAudit } from '../src/scoring/session-score.js';

describe('build identity and version drift', () => {
  it('blocks formal acceptance when dirty', () => {
    const live = createBuildIdentity({ gitCommit: 'abc', gitDirty: true, onFrozenTag: true });
    const frozen = {
      frozen_tag: 'dcait-v0.1-validation',
      assessment_version: 'DCAIT-1',
      task_version: '0.1.0',
      generator_version: '0.1.0',
      scoring_version: '0.1.0',
      validity_rules_version: '0.1.0',
      report_version: '0.1.0',
      database_schema_version: '0.1.0',
      git_commit: 'abc',
    };
    expect(isFormalAcceptanceAllowed(live, frozen).allowed).toBe(false);
  });

  it('blocks formal acceptance when frozen git_commit is missing and not on tag', () => {
    const live = createBuildIdentity({ gitCommit: 'abc', gitDirty: false, onFrozenTag: false });
    const frozen = {
      frozen_tag: 'dcait-v0.1-validation',
      assessment_version: 'DCAIT-1',
      task_version: '0.1.0',
      generator_version: '0.1.0',
      scoring_version: '0.1.0',
      validity_rules_version: '0.1.0',
      report_version: '0.1.0',
      database_schema_version: '0.1.0',
    };
    expect(isFormalAcceptanceAllowed(live, frozen).allowed).toBe(false);
  });

  it('allows formal acceptance on clean matching freeze', () => {
    const live = createBuildIdentity({ gitCommit: 'abc123', gitDirty: false, onFrozenTag: false });
    const frozen = {
      frozen_tag: 'dcait-v0.1-validation',
      assessment_version: 'DCAIT-1',
      task_version: '0.1.0',
      generator_version: '0.1.0',
      scoring_version: '0.1.0',
      validity_rules_version: '0.1.0',
      report_version: '0.1.0',
      database_schema_version: '0.1.0',
      git_commit: 'abc123',
    };
    expect(isFormalAcceptanceAllowed(live, frozen).allowed).toBe(true);
  });

  it('allows formal acceptance when on frozen tag even if SHA annotation differs', () => {
    const live = createBuildIdentity({
      gitCommit: 'tagtip',
      gitDirty: false,
      onFrozenTag: true,
    });
    const frozen = {
      frozen_tag: 'dcait-v0.1-validation',
      assessment_version: 'DCAIT-1',
      task_version: '0.1.0',
      generator_version: '0.1.0',
      scoring_version: '0.1.0',
      validity_rules_version: '0.1.0',
      report_version: '0.1.0',
      database_schema_version: '0.1.0',
      git_commit: 'contentsha',
    };
    expect(isFormalAcceptanceAllowed(live, frozen).allowed).toBe(true);
  });

  it('detects scoring version drift', () => {
    const live = createBuildIdentity({ gitCommit: 'abc', gitDirty: false });
    const frozen = {
      frozen_tag: 'dcait-v0.1-validation',
      assessment_version: 'DCAIT-1',
      task_version: '0.1.0',
      generator_version: '0.1.0',
      scoring_version: '9.9.9',
      validity_rules_version: '0.1.0',
      report_version: '0.1.0',
      database_schema_version: '0.1.0',
      git_commit: 'abc',
    };
    const drifts = detectVersionDrift(live, frozen);
    expect(drifts.some((d) => d.field === 'scoring_version')).toBe(true);
  });
});

describe('integrity summary', () => {
  it('flags duplicates as hard failure', () => {
    const trials = [
      ...miniBlock('vigilance', 1, 1, (c) => ({ respond: c, rt: c ? 300 : null })),
      ...miniBlock('inhibition', 1, 1, (c) => ({ respond: !c, rt: c ? null : 280 })),
    ];
    // Duplicate first trial
    trials.push({ ...trials[0] });
    const session = baseSession();
    const { summary, audit } = scoreSessionWithAudit(session, trials);
    const integrity = buildIntegritySummary({ session, trials, scores: summary, audit });
    expect(integrity.duplicate_trial_keys.length).toBeGreaterThan(0);
    expect(integrity.hard_failure).toBe(true);
  });
});

describe('acceptance overall status gate', () => {
  it('stays NotStarted with empty data', () => {
    expect(
      computeAcceptanceOverallStatus({
        categoryCompletions: {},
        issues: [],
        cameraLogCount: 0,
        usabilityPilotCount: 0,
        formalAcceptanceAllowed: true,
        integrityHardFailures: 0,
      }),
    ).toBe('NotStarted');
  });

  it('blocks on open critical issue', () => {
    expect(
      computeAcceptanceOverallStatus({
        categoryCompletions: { uninterrupted: 1 },
        issues: [
          {
            id: '1',
            severity: 'critical',
            type: 'timing',
            title: 'broken',
            reproducible: true,
            status: 'open',
          },
        ],
        cameraLogCount: 0,
        usabilityPilotCount: 0,
        formalAcceptanceAllowed: true,
        integrityHardFailures: 0,
      }),
    ).toBe('Blocked');
  });

  it('does not auto-pass without full matrix', () => {
    const completions: Record<string, number> = {};
    for (const c of HARDWARE_ACCEPTANCE_CATEGORIES) completions[c.id] = c.minRuns;
    expect(
      computeAcceptanceOverallStatus({
        categoryCompletions: completions,
        issues: [],
        cameraLogCount: 2,
        usabilityPilotCount: 2,
        formalAcceptanceAllowed: true,
        integrityHardFailures: 0,
      }),
    ).toBe('InProgress');
  });

  it('passes only when all minima and formal lock ok', () => {
    const completions: Record<string, number> = {};
    for (const c of HARDWARE_ACCEPTANCE_CATEGORIES) completions[c.id] = c.minRuns;
    expect(
      computeAcceptanceOverallStatus({
        categoryCompletions: completions,
        issues: [],
        cameraLogCount: 6,
        usabilityPilotCount: 5,
        formalAcceptanceAllowed: true,
        integrityHardFailures: 0,
      }),
    ).toBe('Passed');
  });
});
