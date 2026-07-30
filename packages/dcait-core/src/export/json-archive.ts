import type { SessionMeta, TrialRecord } from '../schema/trial.js';
import type { SessionScoreSummary } from '../scoring/session-score.js';
import type { ScoringAudit } from '../scoring/audit-types.js';
import { getVersionManifest } from '../constants.js';

export interface JsonArchive {
  versions: ReturnType<typeof getVersionManifest>;
  assessment_version: string;
  task_version: string;
  generator_version: string;
  scoring_version: string;
  validity_rules_version: string;
  report_version: string;
  database_schema_version: string;
  session: SessionMeta;
  trials: TrialRecord[];
  events?: unknown[];
  scores: SessionScoreSummary;
  scoring_audit?: ScoringAudit;
  exported_at: string;
}

export function buildJsonArchive(
  session: SessionMeta,
  trials: TrialRecord[],
  scores: SessionScoreSummary,
  events: unknown[] = [],
  scoringAudit?: ScoringAudit,
): JsonArchive {
  const versions = getVersionManifest();
  return {
    versions,
    assessment_version: versions.assessment_version,
    task_version: versions.task_version,
    generator_version: versions.generator_version,
    scoring_version: versions.scoring_version,
    validity_rules_version: versions.validity_rules_version,
    report_version: versions.report_version,
    database_schema_version: versions.database_schema_version,
    session,
    trials,
    events,
    scores,
    scoring_audit: scoringAudit,
    exported_at: new Date().toISOString(),
  };
}

export function jsonArchiveToString(archive: JsonArchive): string {
  return `${JSON.stringify(archive, null, 2)}\n`;
}
