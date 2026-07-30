import {
  DEFAULT_CRITICAL_STIMULUS_ID,
  GENERATOR_VERSION,
  ISI_OPTIONS,
  LAPSE_RT_MS,
  RELEASE_LOCKED,
  SCORING_VERSION,
  SEVERE_ONSET_ERROR_MS,
  STIMULUS_DURATION_MS,
  VALID_RT_MAX_MS,
  VALID_RT_MIN_MS,
  VALIDITY_RULES_VERSION,
  getVersionManifest,
} from '../constants.js';

/** Stable hash of locked psychometric / timing parameters for release lock checks. */
export function lockedParameterManifest(): Record<string, string | number | boolean | readonly number[]> {
  return {
    generator_version: GENERATOR_VERSION,
    scoring_version: SCORING_VERSION,
    validity_rules_version: VALIDITY_RULES_VERSION,
    stimulus_duration_ms: STIMULUS_DURATION_MS,
    valid_rt_min_ms: VALID_RT_MIN_MS,
    valid_rt_max_ms: VALID_RT_MAX_MS,
    lapse_rt_ms: LAPSE_RT_MS,
    severe_onset_error_ms: SEVERE_ONSET_ERROR_MS,
    isi_options: ISI_OPTIONS,
    critical_stimulus_id: DEFAULT_CRITICAL_STIMULUS_ID,
  };
}

export function hashLockedParameters(): string {
  return JSON.stringify(lockedParameterManifest());
}

const FROZEN_HASH = hashLockedParameters();

export interface FreezeCheckResult {
  ok: boolean;
  releaseLocked: boolean;
  expectedHash: string;
  actualHash: string;
  versions: ReturnType<typeof getVersionManifest>;
  detail?: string;
}

/**
 * When RELEASE_LOCKED is true, reject any attempt to run with altered
 * timing, critical stimulus, RT bounds, or related locked parameters.
 */
export function assertReleaseFreeze(candidateHash: string = hashLockedParameters()): FreezeCheckResult {
  const versions = getVersionManifest();
  if (!RELEASE_LOCKED) {
    return {
      ok: true,
      releaseLocked: false,
      expectedHash: FROZEN_HASH,
      actualHash: candidateHash,
      versions,
    };
  }
  const ok = candidateHash === FROZEN_HASH;
  return {
    ok,
    releaseLocked: true,
    expectedHash: FROZEN_HASH,
    actualHash: candidateHash,
    versions,
    detail: ok
      ? undefined
      : 'RELEASE_LOCKED: locked parameter manifest mismatch — create a new test version instead of altering v0.1 parameters',
  };
}

export function requireReleaseFreeze(): void {
  const result = assertReleaseFreeze();
  if (!result.ok) {
    throw new Error(result.detail ?? 'Release freeze violation');
  }
}
