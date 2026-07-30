import { invoke } from '@tauri-apps/api/core';

export interface SessionRow {
  session_id: string;
  participant_id: string | null;
  assessment_version: string;
  task_version: string;
  condition_order: string;
  random_seed: number;
  critical_stimulus_id: string;
  state: string;
  technical_valid: number;
  completion_status: string;
  practice_attempts_vigilance: number;
  practice_attempts_inhibition: number;
  instruction_comprehension_flag: number;
  display_refresh_rate: number | null;
  operating_system: string | null;
  device_information: string | null;
  keyboard_information: string | null;
  session_sequence: number;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

const isTauri = () =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

const memoryStore: {
  sessions: SessionRow[];
  sequences: number;
  checkpoints: unknown[];
} = { sessions: [], sequences: 0, checkpoints: [] };

export async function getNextSessionSequence(): Promise<number> {
  if (!isTauri()) return memoryStore.sequences++;
  return invoke<number>('get_next_session_sequence');
}

export async function getDeviceInformation(): Promise<{
  operating_system: string;
  device_information: string;
}> {
  if (!isTauri()) {
    return {
      operating_system: navigator.platform,
      device_information: `web;ua=${navigator.userAgent}`,
    };
  }
  return invoke('get_device_information');
}

export async function createSession(input: Record<string, unknown>): Promise<SessionRow> {
  if (!isTauri()) {
    const row: SessionRow = {
      session_id: crypto.randomUUID(),
      participant_id: (input.participant_id as string | null) ?? null,
      assessment_version: String(input.assessment_version),
      task_version: String(input.task_version),
      condition_order: String(input.condition_order),
      random_seed: Number(input.random_seed),
      critical_stimulus_id: String(input.critical_stimulus_id),
      state: 'device_check',
      technical_valid: 1,
      completion_status: 'incomplete',
      practice_attempts_vigilance: 0,
      practice_attempts_inhibition: 0,
      instruction_comprehension_flag: 0,
      display_refresh_rate: (input.display_refresh_rate as number | null) ?? null,
      operating_system: (input.operating_system as string | null) ?? null,
      device_information: (input.device_information as string | null) ?? null,
      keyboard_information: (input.keyboard_information as string | null) ?? null,
      session_sequence: Number(input.session_sequence),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      completed_at: null,
    };
    memoryStore.sessions.push(row);
    return row;
  }
  return invoke('create_session', { input });
}

export async function updateSessionState(args: Record<string, unknown>): Promise<SessionRow> {
  if (!isTauri()) {
    const id = String(args.session_id);
    const row = memoryStore.sessions.find((s) => s.session_id === id);
    if (!row) throw new Error('session not found');
    row.state = String(args.new_state);
    if (args.completion_status) row.completion_status = String(args.completion_status);
    if (typeof args.technical_valid === 'boolean') row.technical_valid = args.technical_valid ? 1 : 0;
    if (typeof args.practice_attempts_vigilance === 'number') {
      row.practice_attempts_vigilance = args.practice_attempts_vigilance;
    }
    if (typeof args.practice_attempts_inhibition === 'number') {
      row.practice_attempts_inhibition = args.practice_attempts_inhibition;
    }
    if (typeof args.instruction_comprehension_flag === 'boolean') {
      row.instruction_comprehension_flag = args.instruction_comprehension_flag ? 1 : 0;
    }
    row.updated_at = new Date().toISOString();
    return row;
  }
  return invoke('update_session_state', args);
}

export async function saveBlockCheckpoint(input: Record<string, unknown>): Promise<void> {
  if (!isTauri()) {
    memoryStore.checkpoints.push(input);
    return;
  }
  await invoke('save_block_checkpoint', { input });
}

export async function saveScores(sessionId: string, scoresJson: string): Promise<void> {
  if (!isTauri()) return;
  await invoke('save_scores', { sessionId, scoresJson });
}

export async function exportSessionBundle(args: Record<string, unknown>): Promise<string> {
  if (!isTauri()) {
    console.info('Export bundle (browser fallback)', args);
    return 'browser-memory-export';
  }
  return invoke('export_session_bundle', args);
}

export async function listIncompleteSessions(): Promise<SessionRow[]> {
  if (!isTauri()) return memoryStore.sessions.filter((s) => s.completion_status === 'incomplete');
  return invoke('list_incomplete_sessions');
}

export async function loadSession(sessionId: string): Promise<{
  session: SessionRow;
  completed_blocks: Array<[string, number]>;
  trials: unknown[];
}> {
  if (!isTauri()) {
    const session = memoryStore.sessions.find((s) => s.session_id === sessionId);
    if (!session) throw new Error('not found');
    return { session, completed_blocks: [], trials: [] };
  }
  return invoke('load_session', { sessionId });
}

export async function reconcileSessionIntegrity(
  sessionId: string,
): Promise<{ ok: boolean; detail?: string } | null> {
  if (!isTauri()) return { ok: true };
  return invoke('reconcile_session_integrity', { sessionId });
}

export async function saveAcceptanceRun(payload: Record<string, unknown>): Promise<void> {
  if (!isTauri()) {
    console.info('acceptance run', payload);
    return;
  }
  await invoke('save_acceptance_run', { payload: JSON.stringify(payload) });
}

export async function getBuildIdentity(): Promise<{
  git_commit: string;
  git_dirty: boolean;
  on_frozen_tag: boolean;
}> {
  if (!isTauri()) {
    return { git_commit: 'browser-dev', git_dirty: true, on_frozen_tag: false };
  }
  return invoke('get_build_identity');
}

const manualStateKey = 'dcait_manual_acceptance_state';

export async function saveManualAcceptanceState(payload: Record<string, unknown>): Promise<void> {
  if (!isTauri()) {
    localStorage.setItem(manualStateKey, JSON.stringify(payload));
    return;
  }
  await invoke('save_manual_acceptance_state', { payload: JSON.stringify(payload) });
}

export async function loadManualAcceptanceState(): Promise<Record<string, unknown> | null> {
  if (!isTauri()) {
    const raw = localStorage.getItem(manualStateKey);
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
  }
  return invoke('load_manual_acceptance_state');
}

export async function exportManualReports(args: {
  json: string;
  markdown: string;
}): Promise<string> {
  if (!isTauri()) {
    console.info('manual reports', args);
    return 'browser-memory-manual-reports';
  }
  return invoke('export_manual_reports', args);
}
