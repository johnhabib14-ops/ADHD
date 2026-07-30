import type { getVersionManifest } from '../constants.js';

export interface ExclusionReason {
  trial_id: string;
  reason: string;
}

export interface MetricAudit {
  metric_id: string;
  formula_id: string;
  included_trial_ids: string[];
  excluded_trial_ids: string[];
  exclusion_reasons: ExclusionReason[];
  intermediates: Record<string, number | string | null>;
  value: number | string | boolean | null;
}

export interface ScoringAudit {
  versions: ReturnType<typeof getVersionManifest>;
  metrics: MetricAudit[];
  rescore_hash: string;
  scored_at: string;
  disclaimer: string;
}

export function trialKey(t: {
  session_id: string;
  condition: string;
  trial_number: number;
  is_practice: boolean;
}): string {
  return `${t.session_id}|${t.condition}|${t.is_practice ? 'p' : 's'}|${t.trial_number}`;
}
