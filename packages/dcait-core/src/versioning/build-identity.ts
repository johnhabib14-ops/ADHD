import { getVersionManifest, RELEASE_LOCKED } from '../constants.js';

export const FROZEN_TAG = 'dcait-v0.1-validation';

export interface BuildIdentity {
  git_commit: string;
  git_dirty: boolean;
  /** True when HEAD exactly matches the frozen validation tag. */
  on_frozen_tag: boolean;
  frozen_tag: string;
  assessment_version: string;
  task_version: string;
  generator_version: string;
  scoring_version: string;
  validity_rules_version: string;
  report_version: string;
  database_schema_version: string;
  release_locked: boolean;
}

export interface FrozenManifest {
  frozen_tag: string;
  assessment_version: string;
  task_version: string;
  generator_version: string;
  scoring_version: string;
  validity_rules_version: string;
  report_version: string;
  database_schema_version: string;
  git_commit?: string;
}

export function createBuildIdentity(options: {
  gitCommit?: string | null;
  gitDirty?: boolean;
  onFrozenTag?: boolean;
}): BuildIdentity {
  const versions = getVersionManifest();
  return {
    git_commit: options.gitCommit && options.gitCommit.length > 0 ? options.gitCommit : 'unknown',
    git_dirty: options.gitDirty ?? true,
    on_frozen_tag: options.onFrozenTag ?? false,
    frozen_tag: FROZEN_TAG,
    assessment_version: versions.assessment_version,
    task_version: versions.task_version,
    generator_version: versions.generator_version,
    scoring_version: versions.scoring_version,
    validity_rules_version: versions.validity_rules_version,
    report_version: versions.report_version,
    database_schema_version: versions.database_schema_version,
    release_locked: RELEASE_LOCKED,
  };
}

export interface VersionDrift {
  field: string;
  expected: string;
  actual: string;
}

export function detectVersionDrift(
  live: BuildIdentity,
  frozen: FrozenManifest,
): VersionDrift[] {
  const fields: Array<keyof FrozenManifest> = [
    'assessment_version',
    'task_version',
    'generator_version',
    'scoring_version',
    'validity_rules_version',
    'report_version',
    'database_schema_version',
  ];
  const drifts: VersionDrift[] = [];
  for (const field of fields) {
    const expected = String(frozen[field] ?? '');
    const actual = String(live[field as keyof BuildIdentity] ?? '');
    if (expected && actual !== expected) {
      drifts.push({ field, expected, actual });
    }
  }
  if (frozen.git_commit && live.git_commit !== 'unknown' && live.git_commit !== frozen.git_commit) {
    drifts.push({
      field: 'git_commit',
      expected: frozen.git_commit,
      actual: live.git_commit,
    });
  }
  return drifts;
}

export function isFormalAcceptanceAllowed(live: BuildIdentity, frozen: FrozenManifest): {
  allowed: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];
  if (live.git_dirty) reasons.push('Working tree is dirty or commit unknown — freeze a clean build first');
  if (live.git_commit === 'unknown') reasons.push('Git commit not recorded');
  if (!frozen.git_commit && !live.on_frozen_tag) {
    reasons.push('Frozen build manifest has no git_commit — record freeze SHA before formal acceptance');
  }
  const gitMatches =
    live.on_frozen_tag ||
    (!!frozen.git_commit && live.git_commit === frozen.git_commit);
  if (!gitMatches) {
    reasons.push(
      `Not on frozen validation build — checkout tag ${frozen.frozen_tag} (or matching commit ${frozen.git_commit?.slice(0, 10) ?? 'unset'})`,
    );
  }
  const drifts = detectVersionDrift(live, frozen).filter((d) => d.field !== 'git_commit');
  for (const d of drifts) {
    reasons.push(`Version drift: ${d.field} expected ${d.expected}, got ${d.actual}`);
  }
  return { allowed: reasons.length === 0, reasons };
}
