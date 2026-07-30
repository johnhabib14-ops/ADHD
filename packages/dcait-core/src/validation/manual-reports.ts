import type { AcceptanceDashboardInput, ManualIssue } from './acceptance-gate.js';
import {
  computeAcceptanceOverallStatus,
  computeCategoryProgress,
} from './acceptance-gate.js';
import type { BuildIdentity } from '../versioning/build-identity.js';
import type { IntegritySummary } from './integrity-summary.js';

export interface ManualReportBundle {
  generated_at: string;
  build: BuildIdentity;
  overall_status: string;
  manual_acceptance_report: Record<string, unknown>;
  hardware_matrix_report: Record<string, unknown>;
  camera_review_log: unknown[];
  usability_pilot_summary: Record<string, unknown>;
  issue_register: ManualIssue[];
  pilot_readiness_decision: Record<string, unknown>;
}

export function buildManualReportBundle(options: {
  build: BuildIdentity;
  dashboard: AcceptanceDashboardInput;
  acceptanceRuns: unknown[];
  cameraLogs: unknown[];
  usabilityPilots: unknown[];
  issues: ManualIssue[];
  recentIntegrityFailures?: IntegritySummary[];
}): ManualReportBundle {
  const progress = computeCategoryProgress(options.dashboard.categoryCompletions);
  const overall = computeAcceptanceOverallStatus(options.dashboard);
  const openHighCritical = options.issues.filter(
    (i) => i.status === 'open' && (i.severity === 'high' || i.severity === 'critical'),
  );

  const decision =
    overall === 'Passed'
      ? {
          ready_for_classroom_pilot: true,
          status: overall,
          rationale:
            'All required manual categories complete, no open high/critical issues, camera and usability minima met, build identity matches freeze.',
        }
      : {
          ready_for_classroom_pilot: false,
          status: overall,
          rationale:
            'Manual acceptance not Passed. Do not begin class data collection. Complete outstanding categories, resolve blocking issues, or re-freeze after version changes.',
          blockers: [
            ...progress.filter((p) => !p.satisfied).map((p) => `Incomplete: ${p.label} (${p.completedRuns}/${p.minRuns})`),
            ...(options.dashboard.cameraLogCount < 6
              ? [`Camera logs ${options.dashboard.cameraLogCount}/6`]
              : []),
            ...(options.dashboard.usabilityPilotCount < 5
              ? [`Usability pilots ${options.dashboard.usabilityPilotCount}/5`]
              : []),
            ...openHighCritical.map((i) => `Open ${i.severity}: ${i.title}`),
            ...(!options.dashboard.formalAcceptanceAllowed
              ? ['Formal acceptance not allowed (dirty build or version drift)']
              : []),
          ],
        };

  return {
    generated_at: new Date().toISOString(),
    build: options.build,
    overall_status: overall,
    manual_acceptance_report: {
      overall_status: overall,
      categories: progress,
      formal_acceptance_allowed: options.dashboard.formalAcceptanceAllowed,
      integrity_hard_failures: options.dashboard.integrityHardFailures,
      disclaimer:
        'This report reflects administrator-entered manual validation only. It is not psychometric validation.',
    },
    hardware_matrix_report: {
      categories: progress,
      runs: options.acceptanceRuns,
    },
    camera_review_log: options.cameraLogs,
    usability_pilot_summary: {
      n: options.usabilityPilots.length,
      pilots: options.usabilityPilots,
      note: 'No clinical interpretation of performance scores.',
    },
    issue_register: options.issues,
    pilot_readiness_decision: decision,
  };
}

export function reportBundleToMarkdown(bundle: ManualReportBundle): string {
  const categories = (bundle.manual_acceptance_report.categories ?? []) as Array<{
    id: string;
    label: string;
    minRuns: number;
    completedRuns: number;
    satisfied: boolean;
  }>;
  const lines = [
    '# DCAIT-1 Manual Acceptance Report',
    '',
    `Generated: ${bundle.generated_at}`,
    `Overall status: **${bundle.overall_status}**`,
    `Git commit: \`${bundle.build.git_commit}\``,
    `Dirty: ${bundle.build.git_dirty}`,
    `On frozen tag: ${bundle.build.on_frozen_tag}`,
    '',
    '## Pilot readiness',
    '',
    '```json',
    JSON.stringify(bundle.pilot_readiness_decision, null, 2),
    '```',
    '',
    '## Hardware matrix',
    '',
    ...categories.map(
      (c) =>
        `- ${c.satisfied ? '[x]' : '[ ]'} ${c.label}: ${c.completedRuns}/${c.minRuns}`,
    ),
    '',
    `Runs logged: ${Array.isArray(bundle.hardware_matrix_report.runs) ? bundle.hardware_matrix_report.runs.length : 0}`,
    '',
    '## Camera review',
    '',
    `Segments: ${bundle.camera_review_log.length}`,
    '',
    '## Usability pilot',
    '',
    `N: ${bundle.usability_pilot_summary.n}`,
    '',
    '## Issue register',
    '',
    ...bundle.issue_register.map(
      (i) =>
        `- [${i.status}] ${i.severity}/${i.type}: ${i.title}${i.description ? ` — ${i.description}` : ''}`,
    ),
    bundle.issue_register.length === 0 ? '- (none)' : '',
    '',
    '## Disclaimer',
    '',
    'Engineering and manual administration checks only. Not psychometric validation. Not ADHD diagnosis.',
    '',
  ];
  return lines.filter((line, i, arr) => !(line === '' && arr[i - 1] === '')).join('\n');
}
