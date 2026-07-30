export type AcceptanceOverallStatus =
  | 'NotStarted'
  | 'InProgress'
  | 'Blocked'
  | 'Failed'
  | 'Passed';

export type IssueSeverity = 'low' | 'moderate' | 'high' | 'critical';
export type IssueType =
  | 'timing'
  | 'scoring'
  | 'persistence'
  | 'recovery'
  | 'export'
  | 'instruction'
  | 'stimulus'
  | 'usability'
  | 'hardware'
  | 'other';

export interface AcceptanceCategoryDef {
  id: string;
  label: string;
  minRuns: number;
}

export const HARDWARE_ACCEPTANCE_CATEGORIES: AcceptanceCategoryDef[] = [
  { id: 'uninterrupted', label: 'Normal uninterrupted administration', minRuns: 5 },
  { id: 'vigilance_first', label: 'Vigilance-first order', minRuns: 3 },
  { id: 'inhibition_first', label: 'Inhibition-first order', minRuns: 3 },
  { id: 'multi_seed', label: 'Different random seeds', minRuns: 5 },
  { id: 'focus_loss', label: 'Deliberate focus loss', minRuns: 2 },
  { id: 'repeated_keypress', label: 'Repeated keypress behavior', minRuns: 2 },
  { id: 'premature', label: 'Premature responses', minRuns: 2 },
  { id: 'late', label: 'Late responses', minRuns: 2 },
  { id: 'forced_resume', label: 'Forced shutdown and resume', minRuns: 3 },
  { id: 'shutdown_block_transition', label: 'Shutdown during block transition', minRuns: 1 },
  { id: 'shutdown_scoring_export', label: 'Shutdown during scoring/export', minRuns: 1 },
];

export interface CategoryProgress {
  id: string;
  label: string;
  minRuns: number;
  completedRuns: number;
  satisfied: boolean;
}

export interface ManualIssue {
  id: string;
  severity: IssueSeverity;
  type: IssueType;
  title: string;
  description?: string;
  reproducible: boolean;
  status: 'open' | 'resolved';
  session_id?: string;
  trial_ids?: string[];
}

export interface AcceptanceDashboardInput {
  categoryCompletions: Record<string, number>;
  issues: ManualIssue[];
  cameraLogCount: number;
  usabilityPilotCount: number;
  formalAcceptanceAllowed: boolean;
  integrityHardFailures: number;
}

export function computeCategoryProgress(
  completions: Record<string, number>,
): CategoryProgress[] {
  return HARDWARE_ACCEPTANCE_CATEGORIES.map((c) => {
    const completedRuns = completions[c.id] ?? 0;
    return {
      id: c.id,
      label: c.label,
      minRuns: c.minRuns,
      completedRuns,
      satisfied: completedRuns >= c.minRuns,
    };
  });
}

export function computeAcceptanceOverallStatus(
  input: AcceptanceDashboardInput,
): AcceptanceOverallStatus {
  const progress = computeCategoryProgress(input.categoryCompletions);
  const anyStarted =
    progress.some((p) => p.completedRuns > 0) ||
    input.cameraLogCount > 0 ||
    input.usabilityPilotCount > 0 ||
    input.issues.length > 0;

  if (!anyStarted) return 'NotStarted';

  if (input.integrityHardFailures > 0) return 'Failed';

  const openBlocking = input.issues.filter(
    (i) => i.status === 'open' && (i.severity === 'high' || i.severity === 'critical'),
  );
  if (openBlocking.length > 0) return 'Blocked';

  const allCategories = progress.every((p) => p.satisfied);
  const cameraOk = input.cameraLogCount >= 6;
  const usabilityOk = input.usabilityPilotCount >= 5;

  if (allCategories && cameraOk && usabilityOk && input.formalAcceptanceAllowed) {
    return 'Passed';
  }

  return 'InProgress';
}

export const USABILITY_QUESTIONS = [
  'What were you supposed to respond to?',
  'What were you supposed to avoid responding to?',
  'Did the rule change feel clear?',
  'Did any symbols look too similar?',
  'Did you ever forget which rule was active?',
  'Did the pace feel too fast or too slow?',
  'Did anything about the screen or keyboard interfere?',
  'At what point did you start feeling tired or disengaged?',
] as const;
