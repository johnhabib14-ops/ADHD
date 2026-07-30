import type { IsiMs } from '../constants.js';
import type { InternalFeature, StimulusShape } from '../stimuli/types.js';

export type Condition = 'vigilance' | 'inhibition';
export type ConditionOrder = 'vigilance_first' | 'inhibition_first';
export type TrialType = 'critical' | 'noncritical';

export type VigilanceClassification =
  | 'hit'
  | 'omission'
  | 'false_alarm'
  | 'correct_rejection';

export type InhibitionClassification =
  | 'go_hit'
  | 'go_omission'
  | 'no_go_commission'
  | 'successful_inhibition';

export type ResponseClassification = VigilanceClassification | InhibitionClassification;

export type SessionState =
  | 'not_started'
  | 'device_check'
  | 'instructions'
  | 'vigilance_practice'
  | 'vigilance_active'
  | 'break'
  | 'inhibition_practice'
  | 'inhibition_active'
  | 'scoring'
  | 'completed'
  | 'invalid'
  | 'aborted';

export type CompletionStatus = 'incomplete' | 'completed' | 'aborted' | 'invalid';

export interface TrialPlan {
  trialNumber: number;
  blockNumber: number;
  trialNumberWithinBlock: number;
  stimulusId: string;
  stimulusShape: StimulusShape;
  stimulusInternalFeature: InternalFeature;
  critical: boolean;
  isiMs: IsiMs;
  expectedResponse: boolean;
  trialType: TrialType;
}

export interface TrialRecord {
  participant_id: string | null;
  session_id: string;
  assessment_version: string;
  task_version: string;
  condition: Condition;
  condition_order: ConditionOrder;
  random_seed: number;
  block_number: number;
  trial_number: number;
  trial_number_within_block: number;
  is_practice: boolean;
  stimulus_id: string;
  stimulus_shape: StimulusShape;
  stimulus_internal_feature: InternalFeature;
  critical_stimulus: boolean;
  target_status: boolean;
  trial_type: TrialType;
  planned_onset_time: number | null;
  actual_onset_time: number | null;
  onset_timing_error: number | null;
  stimulus_offset_time: number | null;
  interstimulus_interval: IsiMs;
  expected_response: boolean;
  response_made: boolean;
  response_key: string | null;
  response_timestamp: number | null;
  reaction_time_ms: number | null;
  response_classification: ResponseClassification | null;
  accuracy: boolean | null;
  premature_response: boolean;
  late_response: boolean;
  repeated_response: boolean;
  repeated_response_count: number;
  focus_status: 'focused' | 'blurred' | 'unknown';
  application_state: string;
  display_refresh_rate: number | null;
  operating_system: string | null;
  device_information: string | null;
  keyboard_information: string | null;
  session_timestamp: string;
}

export interface SessionMeta {
  session_id: string;
  participant_id: string | null;
  assessment_version: string;
  task_version: string;
  generator_version?: string;
  scoring_version?: string;
  validity_rules_version?: string;
  report_version?: string;
  database_schema_version?: string;
  condition_order: ConditionOrder;
  random_seed: number;
  critical_stimulus_id: string;
  state: SessionState;
  technical_valid: boolean;
  completion_status: CompletionStatus;
  practice_attempts_vigilance: number;
  practice_attempts_inhibition: number;
  instruction_comprehension_flag: boolean;
  display_refresh_rate: number | null;
  operating_system: string | null;
  device_information: string | null;
  keyboard_information: string | null;
  session_timestamp: string;
  session_sequence: number;
}
