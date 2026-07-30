import type { FrozenManifest } from '@dcait/core';

/** Mirrors docs/validation/frozen-build-manifest.json — update both when freezing. */
export const FROZEN_BUILD_MANIFEST: FrozenManifest = {
  frozen_tag: 'dcait-v0.1-validation',
  assessment_version: 'DCAIT-1',
  task_version: '0.1.0',
  generator_version: '0.1.0',
  scoring_version: '0.1.0',
  validity_rules_version: '0.1.0',
  report_version: '0.1.0',
  database_schema_version: '0.1.0',
  git_commit: undefined,
};
