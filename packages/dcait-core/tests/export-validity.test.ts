import { describe, expect, it } from 'vitest';
import { ASSESSMENT_VERSION, TASK_VERSION } from '../src/constants.js';
import { toCsv } from '../src/export/csv.js';
import { buildJsonArchive, jsonArchiveToString } from '../src/export/json-archive.js';
import { dataDictionaryMarkdown } from '../src/export/data-dictionary.js';
import { evaluateValidity } from '../src/scoring/validity.js';
import { scoreSession } from '../src/scoring/session-score.js';
import { classifyTrial } from '../src/scoring/classify.js';
import { generateConditionTrials } from '../src/trial-generator/generator.js';
import type { SessionMeta, TrialRecord } from '../src/schema/trial.js';
import { postErrorSlowing } from '../src/scoring/post-error-slowing.js';
import { median } from '../src/scoring/reaction-time.js';
import fixtures from './fixtures/scoring-manual.json';

function baseSession(overrides: Partial<SessionMeta> = {}): SessionMeta {
  return {
    session_id: 'sess-1',
    participant_id: null,
    assessment_version: ASSESSMENT_VERSION,
    task_version: TASK_VERSION,
    condition_order: 'vigilance_first',
    random_seed: 42,
    critical_stimulus_id: 'diamond_dot',
    state: 'completed',
    technical_valid: true,
    completion_status: 'completed',
    practice_attempts_vigilance: 1,
    practice_attempts_inhibition: 1,
    instruction_comprehension_flag: false,
    display_refresh_rate: 60,
    operating_system: 'test',
    device_information: 'test',
    keyboard_information: 'test',
    session_timestamp: new Date().toISOString(),
    session_sequence: 0,
    ...overrides,
  };
}

function planToRecord(
  plan: ReturnType<typeof generateConditionTrials>[number],
  condition: 'vigilance' | 'inhibition',
  respond: boolean,
  rt: number | null,
): TrialRecord {
  const classified = classifyTrial({
    condition,
    critical: plan.critical,
    expectedResponse: plan.expectedResponse,
    responseMade: respond,
    reactionTimeMs: rt,
  });
  return {
    participant_id: null,
    session_id: 'sess-1',
    assessment_version: ASSESSMENT_VERSION,
    task_version: TASK_VERSION,
    condition,
    condition_order: 'vigilance_first',
    random_seed: 42,
    block_number: plan.blockNumber,
    trial_number: plan.trialNumber,
    trial_number_within_block: plan.trialNumberWithinBlock,
    is_practice: false,
    stimulus_id: plan.stimulusId,
    stimulus_shape: plan.stimulusShape,
    stimulus_internal_feature: plan.stimulusInternalFeature,
    critical_stimulus: plan.critical,
    target_status: plan.expectedResponse,
    trial_type: plan.trialType,
    planned_onset_time: 1000,
    actual_onset_time: 1002,
    onset_timing_error: 2,
    stimulus_offset_time: 1202,
    interstimulus_interval: plan.isiMs,
    expected_response: plan.expectedResponse,
    response_made: respond,
    response_key: respond ? ' ' : null,
    response_timestamp: respond && rt !== null ? 1002 + rt : null,
    reaction_time_ms: rt,
    response_classification: classified.classification,
    accuracy: classified.accuracy,
    premature_response: classified.premature,
    late_response: classified.late,
    repeated_response: false,
    repeated_response_count: 0,
    focus_status: 'focused',
    application_state: `${condition}_active`,
    display_refresh_rate: 60,
    operating_system: 'test',
    device_information: 'test',
    keyboard_information: 'test',
    session_timestamp: new Date().toISOString(),
  };
}

describe('validity and export', () => {
  it('flags incomplete sessions as technical invalid', () => {
    const session = baseSession();
    const result = evaluateValidity({ session, trials: [], expectedScoredTrials: 400 });
    expect(result.technicalValid).toBe(false);
    expect(result.flags.some((f) => f.flag_code === 'INCOMPLETE_SESSION')).toBe(true);
  });

  it('exports CSV and JSON archive', () => {
    const csv = toCsv([{ a: 1, b: 'x,y' }]);
    expect(csv).toContain('a,b');
    expect(csv).toContain('"x,y"');

    const session = baseSession();
    const plans = generateConditionTrials({ seed: 1, condition: 'vigilance' }).slice(0, 5);
    const trials = plans.map((p) =>
      planToRecord(p, 'vigilance', p.expectedResponse, p.expectedResponse ? 300 : null),
    );
    const scores = scoreSession(session, trials);
    const archive = buildJsonArchive(session, trials, scores);
    const text = jsonArchiveToString(archive);
    expect(text).toContain('DCAIT-1');
    expect(dataDictionaryMarkdown()).toContain('reaction_time_ms');
  });
});

describe('post-error slowing', () => {
  it('matches median difference fixture', () => {
    const medC = median(fixtures.postErrorSlowing.afterCommission);
    const medS = median(fixtures.postErrorSlowing.afterSuccess);
    expect(medC! - medS!).toBe(fixtures.postErrorSlowing.pes);
  });

  it('computes PES from trial sequences', () => {
    const trials: TrialRecord[] = [];
    // commission then go
    trials.push(
      planToRecord(
        {
          trialNumber: 1,
          blockNumber: 1,
          trialNumberWithinBlock: 1,
          stimulusId: 'diamond_dot',
          stimulusShape: 'diamond',
          stimulusInternalFeature: 'dot',
          critical: true,
          isiMs: 1000,
          expectedResponse: false,
          trialType: 'critical',
        },
        'inhibition',
        true,
        200,
      ),
    );
    trials.push(
      planToRecord(
        {
          trialNumber: 2,
          blockNumber: 1,
          trialNumberWithinBlock: 2,
          stimulusId: 'circle_dot',
          stimulusShape: 'circle',
          stimulusInternalFeature: 'dot',
          critical: false,
          isiMs: 1500,
          expectedResponse: true,
          trialType: 'noncritical',
        },
        'inhibition',
        true,
        400,
      ),
    );
    // successful inhibition then go
    trials.push(
      planToRecord(
        {
          trialNumber: 3,
          blockNumber: 1,
          trialNumberWithinBlock: 3,
          stimulusId: 'diamond_dot',
          stimulusShape: 'diamond',
          stimulusInternalFeature: 'dot',
          critical: true,
          isiMs: 1000,
          expectedResponse: false,
          trialType: 'critical',
        },
        'inhibition',
        false,
        null,
      ),
    );
    trials.push(
      planToRecord(
        {
          trialNumber: 4,
          blockNumber: 1,
          trialNumberWithinBlock: 4,
          stimulusId: 'square_line',
          stimulusShape: 'square',
          stimulusInternalFeature: 'vertical_line',
          critical: false,
          isiMs: 2200,
          expectedResponse: true,
          trialType: 'noncritical',
        },
        'inhibition',
        true,
        350,
      ),
    );
    expect(postErrorSlowing(trials)).toBe(50);
  });
});

describe('session scoring integration', () => {
  it('scores a perfect-ish vigilance subset', () => {
    const session = baseSession();
    const plans = generateConditionTrials({ seed: 11, condition: 'vigilance' });
    const trials = plans.map((p) =>
      planToRecord(p, 'vigilance', p.expectedResponse, p.expectedResponse ? 310 : null),
    );
    // add inhibition perfect go/no-go
    const inhibPlans = generateConditionTrials({ seed: 11, condition: 'inhibition' });
    const inhibTrials = inhibPlans.map((p) =>
      planToRecord(p, 'inhibition', p.expectedResponse, p.expectedResponse ? 290 : null),
    );
    const scores = scoreSession(session, [...trials, ...inhibTrials]);
    expect(scores.vigilance.omissionRate).toBe(0);
    expect(scores.vigilance.falseAlarmRate).toBe(0);
    expect(scores.inhibition.commissionRate).toBe(0);
    expect(scores.vigilance.dPrime).not.toBeNull();
    expect(scores.validity.technicalValid).toBe(true);
  });
});
