/** User-facing product name. Protocol code remains ASSESSMENT_VERSION. */
export const PRODUCT_NAME = 'Attentis';

/** Instrument / protocol code stamped on exports and validation manifests. */
export const ASSESSMENT_VERSION = 'DCAIT-1';
export const TASK_VERSION = '0.1.0';
export const GENERATOR_VERSION = '0.1.0';
export const SCORING_VERSION = '0.1.0';
export const VALIDITY_RULES_VERSION = '0.1.0';
export const REPORT_VERSION = '0.1.0';
export const DATABASE_SCHEMA_VERSION = '0.1.0';

/** Flip to true when classroom pilot data collection begins. */
export const RELEASE_LOCKED = false;

export const BLOCKS_PER_CONDITION = 4;
export const TRIALS_PER_BLOCK = 50;
export const CRITICAL_PER_BLOCK = 10;
export const NONCRITICAL_PER_BLOCK = 40;
export const TRIALS_PER_CONDITION = BLOCKS_PER_CONDITION * TRIALS_PER_BLOCK;

export const STIMULUS_DURATION_MS = 200;
export const VALID_RT_MIN_MS = 120;
export const VALID_RT_MAX_MS = 900;
export const LAPSE_RT_MS = 600;
export const SEVERE_ONSET_ERROR_MS = 50;

export const ISI_OPTIONS = [1000, 1500, 2200] as const;
export type IsiMs = (typeof ISI_OPTIONS)[number];

export const PRACTICE_TRIALS = 12;
export const PRACTICE_MAX_ATTEMPTS = 3;
export const PRACTICE_MIN_CORRECT = 10;
export const PRACTICE_MAX_PREMATURE = 1;

export const BREAK_DURATION_MS = 45_000;

export const MAX_CONSECUTIVE_CRITICAL = 2;
export const MAX_CONSECUTIVE_NONCRITICAL = 7;

export const DEFAULT_CRITICAL_STIMULUS_ID = 'diamond_dot';

export const RESPONSE_KEY = ' ';

export function getVersionManifest() {
  return {
    assessment_version: ASSESSMENT_VERSION,
    task_version: TASK_VERSION,
    generator_version: GENERATOR_VERSION,
    scoring_version: SCORING_VERSION,
    validity_rules_version: VALIDITY_RULES_VERSION,
    report_version: REPORT_VERSION,
    database_schema_version: DATABASE_SCHEMA_VERSION,
    release_locked: RELEASE_LOCKED,
  };
}
