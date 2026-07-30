import {
  ASSESSMENT_VERSION,
  DATABASE_SCHEMA_VERSION,
  GENERATOR_VERSION,
  REPORT_VERSION,
  SCORING_VERSION,
  TASK_VERSION,
  VALIDITY_RULES_VERSION,
  type IsiMs,
} from '../../src/constants.js';
import { classifyTrial } from '../../src/scoring/classify.js';
import type {
  Condition,
  ConditionOrder,
  SessionMeta,
  StimulusShape,
  TrialRecord,
  InternalFeature,
} from '../../src/index.js';

export function baseSession(overrides: Partial<SessionMeta> = {}): SessionMeta {
  return {
    session_id: 'golden-session',
    participant_id: null,
    assessment_version: ASSESSMENT_VERSION,
    task_version: TASK_VERSION,
    generator_version: GENERATOR_VERSION,
    scoring_version: SCORING_VERSION,
    validity_rules_version: VALIDITY_RULES_VERSION,
    report_version: REPORT_VERSION,
    database_schema_version: DATABASE_SCHEMA_VERSION,
    condition_order: 'vigilance_first',
    random_seed: 1,
    critical_stimulus_id: 'diamond_dot',
    state: 'completed',
    technical_valid: true,
    completion_status: 'completed',
    practice_attempts_vigilance: 1,
    practice_attempts_inhibition: 1,
    instruction_comprehension_flag: false,
    display_refresh_rate: 60,
    operating_system: 'test',
    device_information: 'golden',
    keyboard_information: 'Space',
    session_timestamp: '2026-01-01T00:00:00.000Z',
    session_sequence: 0,
    ...overrides,
  };
}

export function makeTrial(opts: {
  condition: Condition;
  trialNumber: number;
  blockNumber?: number;
  critical: boolean;
  respond: boolean;
  rt?: number | null;
  isi?: IsiMs;
  repeated?: number;
  focus?: 'focused' | 'blurred';
  shape?: StimulusShape;
  feature?: InternalFeature;
  sessionId?: string;
  conditionOrder?: ConditionOrder;
  onsetError?: number;
}): TrialRecord {
  const expectedResponse =
    opts.condition === 'vigilance' ? opts.critical : !opts.critical;
  const rt = opts.respond ? (opts.rt ?? 300) : null;
  const classified = classifyTrial({
    condition: opts.condition,
    critical: opts.critical,
    expectedResponse,
    responseMade: opts.respond,
    reactionTimeMs: rt,
  });
  const stimulusId = opts.critical
    ? 'diamond_dot'
    : `circle_${opts.feature === 'vertical_line' ? 'line' : 'dot'}`;
  return {
    participant_id: null,
    session_id: opts.sessionId ?? 'golden-session',
    assessment_version: ASSESSMENT_VERSION,
    task_version: TASK_VERSION,
    condition: opts.condition,
    condition_order: opts.conditionOrder ?? 'vigilance_first',
    random_seed: 1,
    block_number: opts.blockNumber ?? 1,
    trial_number: opts.trialNumber,
    trial_number_within_block: opts.trialNumber,
    is_practice: false,
    stimulus_id: stimulusId,
    stimulus_shape: opts.shape ?? (opts.critical ? 'diamond' : 'circle'),
    stimulus_internal_feature: opts.feature ?? (opts.critical ? 'dot' : 'dot'),
    critical_stimulus: opts.critical,
    target_status: expectedResponse,
    trial_type: opts.critical ? 'critical' : 'noncritical',
    planned_onset_time: 1000,
    actual_onset_time: 1000 + (opts.onsetError ?? 2),
    onset_timing_error: opts.onsetError ?? 2,
    stimulus_offset_time: 1200,
    interstimulus_interval: opts.isi ?? 1000,
    expected_response: expectedResponse,
    response_made: opts.respond,
    response_key: opts.respond ? ' ' : null,
    response_timestamp: opts.respond && rt !== null ? 1000 + 2 + rt : null,
    reaction_time_ms: rt,
    response_classification: classified.classification,
    accuracy: classified.accuracy,
    premature_response: classified.premature,
    late_response: classified.late,
    repeated_response: (opts.repeated ?? 0) > 0,
    repeated_response_count: opts.repeated ?? 0,
    focus_status: opts.focus ?? 'focused',
    application_state: `${opts.condition}_active`,
    display_refresh_rate: 60,
    operating_system: 'test',
    device_information: 'golden',
    keyboard_information: 'Space',
    session_timestamp: '2026-01-01T00:00:00.000Z',
  };
}

/** Build a short balanced mini-block: 2 critical + 8 noncritical. */
export function miniBlock(
  condition: Condition,
  startTrial: number,
  blockNumber: number,
  respondFn: (critical: boolean, index: number) => { respond: boolean; rt?: number | null },
  isiCycle: IsiMs[] = [1000, 1500, 2200],
): TrialRecord[] {
  const pattern = [false, false, true, false, false, false, true, false, false, false];
  return pattern.map((critical, i) => {
    const r = respondFn(critical, i);
    return makeTrial({
      condition,
      trialNumber: startTrial + i,
      blockNumber,
      critical,
      respond: r.respond,
      rt: r.rt,
      isi: isiCycle[i % isiCycle.length],
    });
  });
}
