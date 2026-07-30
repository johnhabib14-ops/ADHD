import { describe, expect, it } from 'vitest';
import { scoreSessionWithAudit } from '../src/scoring/session-score.js';
import { buildJsonArchive } from '../src/export/json-archive.js';
import { toCsv } from '../src/export/csv.js';
import { reconcileExports } from '../src/validation/reconcile-exports.js';
import { summarizeTiming } from '../src/validation/timing-summary.js';
import { resolveResumeState } from '../src/validation/recovery.js';
import {
  assertReleaseFreeze,
  assertReleaseHasNoCameraMarker,
  isCameraMarkerEnabled,
  getVersionManifest,
} from '../src/index.js';
import { baseSession, miniBlock } from './helpers/golden-trials.js';

describe('scoring audit rescore identity', () => {
  it('produces identical rescore_hash for the same trials', () => {
    const trials = [
      ...miniBlock('vigilance', 1, 1, (c) => ({ respond: c, rt: c ? 300 : null })),
      ...miniBlock('inhibition', 1, 1, (c) => ({ respond: !c, rt: c ? null : 280 })),
    ];
    const session = baseSession();
    const a = scoreSessionWithAudit(session, trials);
    const b = scoreSessionWithAudit(session, trials);
    expect(a.audit.rescore_hash).toBe(b.audit.rescore_hash);
    expect(a.summary.vigilance.dPrime).toBe(b.summary.vigilance.dPrime);
    expect(a.audit.metrics.some((m) => m.metric_id === 'vigilance.dPrime')).toBe(true);
    expect(a.audit.disclaimer).toContain('not psychometric');
  });
});

describe('timing summary', () => {
  it('computes within-frame percentages', () => {
    const s = summarizeTiming({
      refreshRateHz: 60,
      onsetTimingErrors: [2, 4, 8, 16, 1, 3, 5, 7],
      longFrameCount: 1,
    });
    expect(s.frame_ms).toBeCloseTo(1000 / 60, 9);
    expect(s.software_timestamps_only).toBe(true);
    expect(s.pct_within_one_frame).toBe(1);
    expect(s.engineering_pass_95_one_frame).toBe(true);
  });
});

describe('export reconciliation', () => {
  it('passes when sqlite, json, and report agree', () => {
    const trials = [
      ...miniBlock('vigilance', 1, 1, (c) => ({ respond: c, rt: c ? 300 : null })),
      ...miniBlock('inhibition', 1, 1, (c) => ({ respond: !c, rt: c ? null : 280 })),
    ];
    const session = baseSession();
    const { summary, audit } = scoreSessionWithAudit(session, trials);
    const archive = buildJsonArchive(session, trials, summary, [], audit);
    const csv = toCsv(trials as unknown as Array<Record<string, unknown>>);
    const result = reconcileExports({
      sqliteTrials: trials,
      archive,
      trialCsv: csv,
      session,
      reportScores: summary,
    });
    expect(result.ok).toBe(true);
  });
});

describe('recovery resolveResumeState', () => {
  it('marks invalid sessions non-resumable', () => {
    const plan = resolveResumeState({
      savedState: 'invalid',
      completionStatus: 'invalid',
      conditionOrder: 'vigilance_first',
      completedBlocks: [],
    });
    expect(plan.resumable).toBe(false);
  });

  it('skips completed vigilance blocks', () => {
    const plan = resolveResumeState({
      savedState: 'vigilance_active',
      completionStatus: 'incomplete',
      conditionOrder: 'vigilance_first',
      completedBlocks: [
        { condition: 'vigilance', block_number: 1 },
        { condition: 'vigilance', block_number: 2 },
      ],
    });
    expect(plan.resumable).toBe(true);
    expect(plan.nextBlockInCondition).toBe(3);
    expect(plan.activeCondition).toBe('vigilance');
  });
});

describe('version freeze and validation flags', () => {
  it('exposes version manifest', () => {
    const v = getVersionManifest();
    expect(v.generator_version).toBe('0.1.0');
    expect(v.scoring_version).toBe('0.1.0');
    expect(assertReleaseFreeze().ok).toBe(true);
  });

  it('blocks camera marker in production', () => {
    expect(() =>
      assertReleaseHasNoCameraMarker({
        MODE: 'production',
        VITE_DCAIT_CAMERA_MARKER: 'true',
      }),
    ).toThrow();
    expect(
      isCameraMarkerEnabled({
        VITE_DCAIT_VALIDATION: 'true',
        VITE_DCAIT_CAMERA_MARKER: 'true',
        MODE: 'production',
      }),
    ).toBe(false);
    expect(
      isCameraMarkerEnabled({
        VITE_DCAIT_VALIDATION: 'true',
        VITE_DCAIT_CAMERA_MARKER: 'true',
        MODE: 'development',
      }),
    ).toBe(true);
  });
});
