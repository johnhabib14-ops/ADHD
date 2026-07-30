import { SEVERE_ONSET_ERROR_MS } from '../constants.js';
import type { SessionMeta, TrialRecord } from '../schema/trial.js';

export type FlagSeverity = 'technical' | 'behavioral';

export interface ValidityFlag {
  flag_code: string;
  severity: FlagSeverity;
  detail: string;
}

export interface ValidityResult {
  technicalValid: boolean;
  flags: ValidityFlag[];
}

export interface ValidityContext {
  session: SessionMeta;
  trials: TrialRecord[];
  expectedScoredTrials?: number;
  fullscreenExitCount?: number;
  keyboardUnavailable?: boolean;
  sequenceReconstructable?: boolean;
  dataCorrupt?: boolean;
}

export function evaluateValidity(ctx: ValidityContext): ValidityResult {
  const flags: ValidityFlag[] = [];
  const scored = ctx.trials.filter((t) => !t.is_practice);
  const expected = ctx.expectedScoredTrials ?? 400;

  if (ctx.dataCorrupt) {
    flags.push({
      flag_code: 'DATA_CORRUPTION',
      severity: 'technical',
      detail: 'Unrecoverable data corruption detected',
    });
  }

  if (ctx.sequenceReconstructable === false) {
    flags.push({
      flag_code: 'SEQUENCE_UNRECONSTRUCTABLE',
      severity: 'technical',
      detail: 'Randomization sequence cannot be reconstructed',
    });
  }

  if (ctx.keyboardUnavailable) {
    flags.push({
      flag_code: 'KEYBOARD_UNAVAILABLE',
      severity: 'technical',
      detail: 'Keyboard input became unavailable',
    });
  }

  const missingTiming = scored.filter(
    (t) => t.planned_onset_time === null || t.actual_onset_time === null,
  );
  if (scored.length > 0 && missingTiming.length > scored.length * 0.01) {
    flags.push({
      flag_code: 'MISSING_TRIAL_DATA',
      severity: 'technical',
      detail: `${missingTiming.length} trials missing onset timestamps`,
    });
  }

  const severeOnset = scored.filter(
    (t) =>
      t.onset_timing_error !== null && Math.abs(t.onset_timing_error) > SEVERE_ONSET_ERROR_MS,
  );
  if (scored.length > 0 && severeOnset.length / scored.length > 0.05) {
    flags.push({
      flag_code: 'SEVERE_ONSET_TIMING',
      severity: 'technical',
      detail: `${((severeOnset.length / scored.length) * 100).toFixed(1)}% trials with severe onset error`,
    });
  }

  if (scored.length < expected * 0.8) {
    flags.push({
      flag_code: 'INCOMPLETE_SESSION',
      severity: 'technical',
      detail: `Only ${scored.length}/${expected} scored trials completed`,
    });
  }

  if ((ctx.fullscreenExitCount ?? 0) >= 3) {
    flags.push({
      flag_code: 'REPEATED_FULLSCREEN_EXIT',
      severity: 'technical',
      detail: `Fullscreen exited ${ctx.fullscreenExitCount} times`,
    });
  }

  if (ctx.session.instruction_comprehension_flag || ctx.session.practice_attempts_vigilance >= 3 || ctx.session.practice_attempts_inhibition >= 3) {
    flags.push({
      flag_code: 'PRACTICE_FAILED',
      severity: 'behavioral',
      detail: 'Practice required three attempts or instruction comprehension flag set',
    });
  }

  const vig = scored.filter((t) => t.condition === 'vigilance');
  const vigTargets = vig.filter((t) => t.critical_stimulus);
  const vigOmissions = vigTargets.filter((t) => t.response_classification === 'omission').length;
  if (vigTargets.length && vigOmissions / vigTargets.length > 0.3) {
    flags.push({
      flag_code: 'HIGH_VIGILANCE_OMISSIONS',
      severity: 'behavioral',
      detail: `Vigilance omissions ${(vigOmissions / vigTargets.length).toFixed(2)}`,
    });
  }

  const inhib = scored.filter((t) => t.condition === 'inhibition');
  const go = inhib.filter((t) => !t.critical_stimulus);
  const goOm = go.filter((t) => t.response_classification === 'go_omission').length;
  if (go.length && goOm / go.length > 0.2) {
    flags.push({
      flag_code: 'HIGH_GO_OMISSIONS',
      severity: 'behavioral',
      detail: `Go omissions ${(goOm / go.length).toFixed(2)}`,
    });
  }

  const premature = scored.filter((t) => t.premature_response).length;
  if (scored.length && premature / scored.length > 0.1) {
    flags.push({
      flag_code: 'HIGH_PREMATURE',
      severity: 'behavioral',
      detail: `Premature rate ${(premature / scored.length).toFixed(2)}`,
    });
  }

  const expectedResponses = scored.filter((t) => t.expected_response).length;
  const madeExpected = scored.filter((t) => t.expected_response && t.response_made).length;
  if (expectedResponses && madeExpected / expectedResponses < 0.5) {
    flags.push({
      flag_code: 'LOW_EXPECTED_RESPONDING',
      severity: 'behavioral',
      detail: 'Fewer than 50% of expected responses made',
    });
  }

  const anyResponse = scored.filter((t) => t.response_made).length;
  if (scored.length && anyResponse / scored.length > 0.95) {
    flags.push({
      flag_code: 'NEAR_UNIVERSAL_RESPONDING',
      severity: 'behavioral',
      detail: 'More than 95% of trials received a response',
    });
  }

  const repeats = scored.filter((t) => t.repeated_response).length;
  if (scored.length && repeats / scored.length > 0.1) {
    flags.push({
      flag_code: 'HIGH_REPEATED_KEYPRESS',
      severity: 'behavioral',
      detail: `Repeated keypresses on ${(repeats / scored.length).toFixed(2)} of trials`,
    });
  }

  if (scored.some((t) => t.focus_status === 'blurred')) {
    flags.push({
      flag_code: 'FOCUS_LOSS',
      severity: 'behavioral',
      detail: 'Focus lost during active testing',
    });
  }

  const validRts = scored.filter(
    (t) =>
      t.response_made &&
      t.reaction_time_ms !== null &&
      !t.premature_response &&
      !t.late_response,
  );
  for (const condition of ['vigilance', 'inhibition'] as const) {
    const n = validRts.filter((t) => t.condition === condition).length;
    if (scored.some((t) => t.condition === condition) && n < 20) {
      flags.push({
        flag_code: 'TOO_FEW_VALID_RT',
        severity: 'behavioral',
        detail: `Fewer than 20 valid RTs in ${condition}`,
      });
    }
  }

  const technicalValid = !flags.some((f) => f.severity === 'technical');
  return { technicalValid, flags };
}
