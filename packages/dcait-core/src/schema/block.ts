export type { Condition, ConditionOrder, SessionState, CompletionStatus, SessionMeta } from './trial.js';

export interface BlockSummaryRow {
  session_id: string;
  condition: string;
  block_number: number;
  trial_count: number;
  omission_rate: number | null;
  commission_rate: number | null;
  median_rt: number | null;
  rt_sd: number | null;
  rt_cv: number | null;
  premature_count: number;
  d_prime: number | null;
  criterion: number | null;
}
