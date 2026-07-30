import {
  HARDWARE_ACCEPTANCE_CATEGORIES,
  USABILITY_QUESTIONS,
  createBuildIdentity,
  detectVersionDrift,
  isFormalAcceptanceAllowed,
  computeAcceptanceOverallStatus,
  computeCategoryProgress,
  buildManualReportBundle,
  reportBundleToMarkdown,
  type AcceptanceOverallStatus,
  type BuildIdentity,
  type ManualIssue,
  type FrozenManifest,
} from '@dcait/core';
import { useEffect, useMemo, useState } from 'react';
import * as api from '../lib/tauri-api';
import { FROZEN_BUILD_MANIFEST } from '../lib/frozen-manifest';

interface Props {
  onClose: () => void;
  /** Optional hard-failure signal from the most recent completed session. */
  lastIntegrityHardFailure?: boolean;
}

type Tab = 'dashboard' | 'hardware' | 'camera' | 'usability' | 'issues' | 'reports';

interface DeviceMeta {
  laptop_model: string;
  operating_system: string;
  display_refresh_rate_hz: string;
  keyboard_type: string;
}

interface HardwareRun {
  id: string;
  categories: string[];
  pass: boolean;
  notes: string;
  reviewer: string;
  date: string;
  device: DeviceMeta;
  git_commit: string;
  versions: BuildIdentity;
  formal_acceptance_eligible: boolean;
}

interface CameraLogEntry {
  id: string;
  segment_number: number;
  condition: string;
  block: number;
  trial_range: string;
  recording_device: string;
  frame_rate: number;
  observations: string;
  reviewer: string;
  git_commit: string;
  recorded_at: string;
  note: string;
}

interface UsabilityEntry {
  id: string;
  participant_code: string;
  practice_attempts: number;
  passed_practice_first_attempt: boolean;
  rule_comprehension: string;
  condition_confusion: boolean;
  visual_discrimination_problems: boolean;
  fatigue: string;
  task_length_feedback: string;
  accidental_responses: boolean;
  discomfort: boolean;
  technical_interruptions: boolean;
  comments: string;
  answers: Record<string, string>;
  reviewer: string;
  recorded_at: string;
}

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'hardware', label: 'Hardware matrix' },
  { id: 'camera', label: 'Camera log' },
  { id: 'usability', label: 'Usability' },
  { id: 'issues', label: 'Issues' },
  { id: 'reports', label: 'Reports' },
];

function statusClass(status: AcceptanceOverallStatus): string {
  switch (status) {
    case 'Passed':
      return 'ma-status-badge ma-status-badge--passed';
    case 'Failed':
      return 'ma-status-badge ma-status-badge--failed';
    case 'Blocked':
      return 'ma-status-badge ma-status-badge--blocked';
    case 'InProgress':
      return 'ma-status-badge ma-status-badge--progress';
    default:
      return 'ma-status-badge';
  }
}

function emptyUsability() {
  return {
    participant_code: '',
    practice_attempts: 1,
    passed_practice_first_attempt: true,
    rule_comprehension: '',
    condition_confusion: false,
    visual_discrimination_problems: false,
    fatigue: '',
    task_length_feedback: '',
    accidental_responses: false,
    discomfort: false,
    technical_interruptions: false,
    comments: '',
    answers: {} as Record<string, string>,
  };
}

export function ManualAcceptanceDashboard({ onClose, lastIntegrityHardFailure }: Props) {
  const [tab, setTab] = useState<Tab>('dashboard');
  const [build, setBuild] = useState(() => createBuildIdentity({ gitDirty: true }));
  const [reviewer, setReviewer] = useState('');
  const [deviceMeta, setDeviceMeta] = useState<DeviceMeta>({
    laptop_model: '',
    operating_system: '',
    display_refresh_rate_hz: '',
    keyboard_type: '',
  });
  const [categoryCompletions, setCategoryCompletions] = useState<Record<string, number>>({});
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [runNotes, setRunNotes] = useState('');
  const [runPass, setRunPass] = useState(true);
  const [acceptanceRuns, setAcceptanceRuns] = useState<HardwareRun[]>([]);
  const [cameraLogs, setCameraLogs] = useState<CameraLogEntry[]>([]);
  const [usabilityPilots, setUsabilityPilots] = useState<UsabilityEntry[]>([]);
  const [issues, setIssues] = useState<ManualIssue[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [integrityFailures, setIntegrityFailures] = useState(0);
  const [usa, setUsa] = useState(emptyUsability);
  const [cam, setCam] = useState({
    segment_number: 1,
    condition: 'vigilance',
    block: 1,
    trial_range: '',
    recording_device: '',
    frame_rate: 240,
    observations: '',
  });
  const [issueDraft, setIssueDraft] = useState({
    severity: 'moderate' as ManualIssue['severity'],
    type: 'usability' as ManualIssue['type'],
    title: '',
    description: '',
    reproducible: true,
    session_id: '',
    trial_ids: '',
  });

  useEffect(() => {
    void (async () => {
      const info = await api.getBuildIdentity();
      setBuild(
        createBuildIdentity({
          gitCommit: info.git_commit,
          gitDirty: info.git_dirty,
          onFrozenTag: info.on_frozen_tag,
        }),
      );
      const device = await api.getDeviceInformation();
      setDeviceMeta((d) => ({
        ...d,
        operating_system: device.operating_system || d.operating_system,
      }));
      const stored = await api.loadManualAcceptanceState();
      if (!stored) return;
      setCategoryCompletions(
        (stored.categoryCompletions as Record<string, number> | undefined) ?? {},
      );
      setAcceptanceRuns((stored.acceptanceRuns as HardwareRun[] | undefined) ?? []);
      setCameraLogs((stored.cameraLogs as CameraLogEntry[] | undefined) ?? []);
      setUsabilityPilots((stored.usabilityPilots as UsabilityEntry[] | undefined) ?? []);
      setIssues((stored.issues as ManualIssue[] | undefined) ?? []);
      setIntegrityFailures((stored.integrityHardFailures as number | undefined) ?? 0);
      if (typeof stored.reviewer === 'string') setReviewer(stored.reviewer);
      if (stored.deviceMeta && typeof stored.deviceMeta === 'object') {
        setDeviceMeta((d) => ({ ...d, ...(stored.deviceMeta as DeviceMeta) }));
      }
    })();
  }, []);

  useEffect(() => {
    if (!lastIntegrityHardFailure) return;
    setIntegrityFailures((n) => (n > 0 ? n : 1));
  }, [lastIntegrityHardFailure]);

  const frozen: FrozenManifest = FROZEN_BUILD_MANIFEST;
  const formal = useMemo(() => isFormalAcceptanceAllowed(build, frozen), [build, frozen]);
  const drifts = useMemo(() => detectVersionDrift(build, frozen), [build, frozen]);
  const progress = useMemo(
    () => computeCategoryProgress(categoryCompletions),
    [categoryCompletions],
  );
  const overall = useMemo(
    () =>
      computeAcceptanceOverallStatus({
        categoryCompletions,
        issues,
        cameraLogCount: cameraLogs.length,
        usabilityPilotCount: usabilityPilots.length,
        formalAcceptanceAllowed: formal.allowed,
        integrityHardFailures: integrityFailures,
      }),
    [
      categoryCompletions,
      issues,
      cameraLogs.length,
      usabilityPilots.length,
      formal.allowed,
      integrityFailures,
    ],
  );
  const openBlocking = issues.filter(
    (i) => i.status === 'open' && (i.severity === 'high' || i.severity === 'critical'),
  );

  const persist = async (next?: {
    categoryCompletions?: Record<string, number>;
    acceptanceRuns?: HardwareRun[];
    cameraLogs?: CameraLogEntry[];
    usabilityPilots?: UsabilityEntry[];
    issues?: ManualIssue[];
    integrityHardFailures?: number;
    reviewer?: string;
    deviceMeta?: DeviceMeta;
  }) => {
    const payload = {
      categoryCompletions: next?.categoryCompletions ?? categoryCompletions,
      acceptanceRuns: next?.acceptanceRuns ?? acceptanceRuns,
      cameraLogs: next?.cameraLogs ?? cameraLogs,
      usabilityPilots: next?.usabilityPilots ?? usabilityPilots,
      issues: next?.issues ?? issues,
      integrityHardFailures: next?.integrityHardFailures ?? integrityFailures,
      reviewer: next?.reviewer ?? reviewer,
      deviceMeta: next?.deviceMeta ?? deviceMeta,
      build,
      updated_at: new Date().toISOString(),
    };
    await api.saveManualAcceptanceState(payload);
  };

  const requireReviewer = (): boolean => {
    if (reviewer.trim()) return true;
    setStatusMsg('Reviewer name required');
    return false;
  };

  const saveHardwareRun = async () => {
    if (!requireReviewer()) return;
    if (!deviceMeta.laptop_model.trim() || !deviceMeta.keyboard_type.trim()) {
      setStatusMsg('Laptop model and keyboard type are required for hardware runs');
      return;
    }
    if (!selectedCategories.length) {
      setStatusMsg('Select at least one category this run satisfies');
      return;
    }
    const run: HardwareRun = {
      id: crypto.randomUUID(),
      categories: selectedCategories,
      pass: runPass,
      notes: runNotes,
      reviewer,
      date: new Date().toISOString(),
      device: deviceMeta,
      git_commit: build.git_commit,
      versions: build,
      formal_acceptance_eligible: formal.allowed,
    };
    const nextCompletions = { ...categoryCompletions };
    if (runPass) {
      for (const id of selectedCategories) {
        nextCompletions[id] = (nextCompletions[id] ?? 0) + 1;
      }
    }
    const nextRuns = [...acceptanceRuns, run];
    setCategoryCompletions(nextCompletions);
    setAcceptanceRuns(nextRuns);
    await persist({ categoryCompletions: nextCompletions, acceptanceRuns: nextRuns });
    await api.saveAcceptanceRun({ ...run });
    setStatusMsg(
      formal.allowed
        ? `Saved hardware run (${selectedCategories.join(', ')})`
        : `Saved exploratory run — formal Passed blocked: ${formal.reasons.join('; ')}`,
    );
    setSelectedCategories([]);
    setRunNotes('');
  };

  const saveCamera = async () => {
    if (!requireReviewer()) return;
    if (!cam.observations.trim()) {
      setStatusMsg('Camera observations are required');
      return;
    }
    const entry: CameraLogEntry = {
      id: crypto.randomUUID(),
      ...cam,
      reviewer,
      git_commit: build.git_commit,
      recorded_at: new Date().toISOString(),
      note: 'Camera observations only — do not infer physical display latency from software timestamps.',
    };
    const next = [...cameraLogs, entry];
    setCameraLogs(next);
    await persist({ cameraLogs: next });
    setStatusMsg(`Camera segment ${cam.segment_number} saved`);
    setCam((c) => ({
      ...c,
      segment_number: c.segment_number + 1,
      observations: '',
      trial_range: '',
    }));
  };

  const saveUsability = async () => {
    if (!requireReviewer()) return;
    if (!usa.participant_code.trim()) {
      setStatusMsg('Participant code required (no other PII)');
      return;
    }
    const unanswered = USABILITY_QUESTIONS.filter((q) => !(usa.answers[q] ?? '').trim());
    if (unanswered.length) {
      setStatusMsg(`Answer all eight post-task questions (${unanswered.length} remaining)`);
      return;
    }
    const entry: UsabilityEntry = {
      id: crypto.randomUUID(),
      ...usa,
      reviewer,
      recorded_at: new Date().toISOString(),
    };
    const next = [...usabilityPilots, entry];
    setUsabilityPilots(next);
    await persist({ usabilityPilots: next });
    setStatusMsg(`Usability entry saved for ${usa.participant_code}`);
    setUsa(emptyUsability());
  };

  const saveIssue = async () => {
    if (!requireReviewer()) return;
    if (!issueDraft.title.trim()) {
      setStatusMsg('Issue title required');
      return;
    }
    const entry: ManualIssue = {
      id: crypto.randomUUID(),
      severity: issueDraft.severity,
      type: issueDraft.type,
      title: issueDraft.title.trim(),
      description: issueDraft.description.trim() || undefined,
      reproducible: issueDraft.reproducible,
      status: 'open',
      session_id: issueDraft.session_id.trim() || undefined,
      trial_ids: issueDraft.trial_ids
        ? issueDraft.trial_ids.split(',').map((s) => s.trim()).filter(Boolean)
        : undefined,
    };
    const next = [...issues, entry];
    setIssues(next);
    await persist({ issues: next });
    setStatusMsg('Issue recorded');
    setIssueDraft((d) => ({
      ...d,
      title: '',
      description: '',
      session_id: '',
      trial_ids: '',
    }));
  };

  const resolveIssue = async (id: string) => {
    const next = issues.map((i) => (i.id === id ? { ...i, status: 'resolved' as const } : i));
    setIssues(next);
    await persist({ issues: next });
  };

  const exportReports = async () => {
    const bundle = buildManualReportBundle({
      build,
      dashboard: {
        categoryCompletions,
        issues,
        cameraLogCount: cameraLogs.length,
        usabilityPilotCount: usabilityPilots.length,
        formalAcceptanceAllowed: formal.allowed,
        integrityHardFailures: integrityFailures,
      },
      acceptanceRuns,
      cameraLogs,
      usabilityPilots,
      issues,
    });
    const path = await api.exportManualReports({
      json: JSON.stringify(bundle, null, 2),
      markdown: reportBundleToMarkdown(bundle),
    });
    setStatusMsg(`Reports written to ${path}`);
  };

  return (
    <section className="panel acceptance-dash" aria-label="Manual acceptance dashboard">
      <header className="ma-header">
        <div>
          <span className="panel-kicker">Validation · administrator only</span>
          <h2>Manual acceptance</h2>
        </div>
        <div className="ma-header__actions">
          <span className={statusClass(overall)} aria-live="polite">
            {overall}
          </span>
          <button type="button" className="btn--secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </header>

      <div
        className={`banner validation-banner${build.git_dirty ? ' validation-banner--dirty' : ''}`}
      >
        <div>
          {build.frozen_tag} · commit{' '}
          <code>{build.git_commit.slice(0, 10)}</code>
          {build.git_dirty ? ' · DIRTY' : ''}
          {build.on_frozen_tag ? ' · on frozen tag' : ''}
        </div>
        <div className="validation-stamps">
          assessment {build.assessment_version} · task {build.task_version} · generator{' '}
          {build.generator_version} · scoring {build.scoring_version} · validity{' '}
          {build.validity_rules_version} · report {build.report_version} · db{' '}
          {build.database_schema_version}
        </div>
      </div>

      {!formal.allowed && (
        <p className="banner" role="status">
          Formal Passed blocked: {formal.reasons.join('; ')}
        </p>
      )}
      {drifts.length > 0 && (
        <p className="banner" role="status">
          Version drift vs freeze — start a new validation cycle:{' '}
          {drifts.map((d) => `${d.field} (${d.expected} → ${d.actual})`).join('; ')}
        </p>
      )}
      <p className="disclaimer">
        Administrator tooling only. Entries are never auto-marked passed. Engineering and usability
        checks only — not psychometric validation or ADHD diagnosis.
      </p>

      <div className="ma-meta-bar">
        <label>
          Reviewer
          <input
            value={reviewer}
            onChange={(e) => setReviewer(e.target.value)}
            onBlur={() => void persist({ reviewer })}
            autoComplete="name"
          />
        </label>
        <label>
          Laptop model
          <input
            value={deviceMeta.laptop_model}
            onChange={(e) => setDeviceMeta({ ...deviceMeta, laptop_model: e.target.value })}
            onBlur={() => void persist({ deviceMeta })}
          />
        </label>
        <label>
          OS
          <input
            value={deviceMeta.operating_system}
            onChange={(e) => setDeviceMeta({ ...deviceMeta, operating_system: e.target.value })}
            onBlur={() => void persist({ deviceMeta })}
          />
        </label>
        <label>
          Refresh Hz
          <input
            value={deviceMeta.display_refresh_rate_hz}
            onChange={(e) =>
              setDeviceMeta({ ...deviceMeta, display_refresh_rate_hz: e.target.value })
            }
            onBlur={() => void persist({ deviceMeta })}
          />
        </label>
        <label>
          Keyboard
          <input
            value={deviceMeta.keyboard_type}
            onChange={(e) => setDeviceMeta({ ...deviceMeta, keyboard_type: e.target.value })}
            onBlur={() => void persist({ deviceMeta })}
          />
        </label>
      </div>

      <nav className="ma-tabs" aria-label="Manual acceptance sections">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className={tab === id ? 'ma-tab ma-tab--active' : 'ma-tab'}
            aria-selected={tab === id}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === 'dashboard' && (
        <div className="ma-panel">
          <h3>Progress</h3>
          <div className="ma-stat-row">
            <div className="stat-tile">
              <span className="stat-tile__label">Hardware categories</span>
              <span className="stat-tile__value">
                {progress.filter((p) => p.satisfied).length}/{progress.length}
              </span>
            </div>
            <div className="stat-tile">
              <span className="stat-tile__label">Camera segments</span>
              <span className="stat-tile__value">{cameraLogs.length}/6</span>
            </div>
            <div className="stat-tile">
              <span className="stat-tile__label">Usability pilots</span>
              <span className="stat-tile__value">{usabilityPilots.length}/5</span>
            </div>
            <div className="stat-tile">
              <span className="stat-tile__label">Open high/critical</span>
              <span className="stat-tile__value">{openBlocking.length}</span>
            </div>
          </div>
          <ul className="ma-progress-list">
            {progress.map((p) => (
              <li key={p.id} className={p.satisfied ? 'ma-progress-list__done' : undefined}>
                <span aria-hidden="true">{p.satisfied ? '✓' : '○'}</span>
                <span>
                  {p.label}: {p.completedRuns}/{p.minRuns}
                </span>
              </li>
            ))}
          </ul>
          <label>
            Integrity hard-failure count (administrator-entered from completed runs)
            <input
              type="number"
              min={0}
              value={integrityFailures}
              onChange={(e) => {
                const n = Number(e.target.value);
                setIntegrityFailures(n);
                void persist({ integrityHardFailures: n });
              }}
            />
          </label>
          {lastIntegrityHardFailure && (
            <p className="banner">Most recent completed session reported an integrity hard failure.</p>
          )}
        </div>
      )}

      {tab === 'hardware' && (
        <div className="ma-panel">
          <h3>Hardware acceptance run</h3>
          <p>One administration may satisfy multiple categories. Failures are recorded but do not increment completion counts.</p>
          <div className="ma-checklist">
            {HARDWARE_ACCEPTANCE_CATEGORIES.map((c) => (
              <label key={c.id}>
                <input
                  type="checkbox"
                  checked={selectedCategories.includes(c.id)}
                  onChange={(e) => {
                    setSelectedCategories((prev) =>
                      e.target.checked ? [...prev, c.id] : prev.filter((x) => x !== c.id),
                    );
                  }}
                />
                <span>
                  {c.label}{' '}
                  <span className="ma-muted">
                    ({categoryCompletions[c.id] ?? 0}/{c.minRuns})
                  </span>
                </span>
              </label>
            ))}
          </div>
          <div className="row">
            <label className="ma-inline">
              <input type="radio" checked={runPass} onChange={() => setRunPass(true)} /> Pass
            </label>
            <label className="ma-inline">
              <input type="radio" checked={!runPass} onChange={() => setRunPass(false)} /> Fail
            </label>
          </div>
          <label>
            Notes / session ID / observations
            <textarea
              value={runNotes}
              onChange={(e) => setRunNotes(e.target.value)}
              rows={3}
            />
          </label>
          <button type="button" onClick={() => void saveHardwareRun()}>
            Save hardware run
          </button>
          {acceptanceRuns.length > 0 && (
            <ul className="ma-history">
              {acceptanceRuns
                .slice()
                .reverse()
                .slice(0, 8)
                .map((r) => (
                  <li key={r.id}>
                    <strong>{r.pass ? 'PASS' : 'FAIL'}</strong> · {r.categories.join(', ')} ·{' '}
                    {new Date(r.date).toLocaleString()} · {r.reviewer}
                    {r.notes ? ` — ${r.notes}` : ''}
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'camera' && (
        <div className="ma-panel">
          <h3>240 fps camera segment</h3>
          <p className="disclaimer">
            Do not infer physical display latency from software timestamps. Log missing
            presentations, frame stalls, marker/stimulus mismatches, irregular pauses, and late
            deterioration.
          </p>
          <div className="ma-form-grid">
            <label>
              Segment
              <input
                type="number"
                min={1}
                value={cam.segment_number}
                onChange={(e) => setCam({ ...cam, segment_number: Number(e.target.value) })}
              />
            </label>
            <label>
              Condition
              <select
                value={cam.condition}
                onChange={(e) => setCam({ ...cam, condition: e.target.value })}
              >
                <option value="vigilance">vigilance</option>
                <option value="inhibition">inhibition</option>
              </select>
            </label>
            <label>
              Block
              <input
                type="number"
                min={1}
                max={4}
                value={cam.block}
                onChange={(e) => setCam({ ...cam, block: Number(e.target.value) })}
              />
            </label>
            <label>
              FPS
              <input
                type="number"
                value={cam.frame_rate}
                onChange={(e) => setCam({ ...cam, frame_rate: Number(e.target.value) })}
              />
            </label>
          </div>
          <label>
            Trial range
            <input
              value={cam.trial_range}
              placeholder="e.g. 1–20 or 180–200"
              onChange={(e) => setCam({ ...cam, trial_range: e.target.value })}
            />
          </label>
          <label>
            Recording device
            <input
              value={cam.recording_device}
              placeholder="Phone model"
              onChange={(e) => setCam({ ...cam, recording_device: e.target.value })}
            />
          </label>
          <label>
            Observations
            <textarea
              value={cam.observations}
              onChange={(e) => setCam({ ...cam, observations: e.target.value })}
              rows={4}
            />
          </label>
          <button type="button" onClick={() => void saveCamera()}>
            Save camera segment
          </button>
          {cameraLogs.length > 0 && (
            <ul className="ma-history">
              {cameraLogs
                .slice()
                .reverse()
                .map((c) => (
                  <li key={c.id}>
                    Seg {c.segment_number} · {c.condition} b{c.block} · {c.frame_rate} fps ·{' '}
                    {c.trial_range || 'range n/a'} — {c.observations.slice(0, 120)}
                    {c.observations.length > 120 ? '…' : ''}
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'usability' && (
        <div className="ma-panel">
          <h3>Usability pilot</h3>
          <p>Participant code only. Do not interpret performance clinically.</p>
          <div className="ma-form-grid">
            <label>
              Participant code
              <input
                value={usa.participant_code}
                onChange={(e) => setUsa({ ...usa, participant_code: e.target.value })}
              />
            </label>
            <label>
              Practice attempts
              <input
                type="number"
                min={1}
                value={usa.practice_attempts}
                onChange={(e) => setUsa({ ...usa, practice_attempts: Number(e.target.value) })}
              />
            </label>
          </div>
          <div className="ma-checklist">
            <label>
              <input
                type="checkbox"
                checked={usa.passed_practice_first_attempt}
                onChange={(e) =>
                  setUsa({ ...usa, passed_practice_first_attempt: e.target.checked })
                }
              />
              Passed practice on first attempt
            </label>
            <label>
              <input
                type="checkbox"
                checked={usa.condition_confusion}
                onChange={(e) => setUsa({ ...usa, condition_confusion: e.target.checked })}
              />
              Confused active condition after practice
            </label>
            <label>
              <input
                type="checkbox"
                checked={usa.visual_discrimination_problems}
                onChange={(e) =>
                  setUsa({ ...usa, visual_discrimination_problems: e.target.checked })
                }
              />
              Visual discrimination problems
            </label>
            <label>
              <input
                type="checkbox"
                checked={usa.accidental_responses}
                onChange={(e) => setUsa({ ...usa, accidental_responses: e.target.checked })}
              />
              Accidental responses
            </label>
            <label>
              <input
                type="checkbox"
                checked={usa.discomfort}
                onChange={(e) => setUsa({ ...usa, discomfort: e.target.checked })}
              />
              Physical discomfort
            </label>
            <label>
              <input
                type="checkbox"
                checked={usa.technical_interruptions}
                onChange={(e) => setUsa({ ...usa, technical_interruptions: e.target.checked })}
              />
              Technical interruptions
            </label>
          </div>
          <label>
            Rule comprehension (own words)
            <textarea
              value={usa.rule_comprehension}
              onChange={(e) => setUsa({ ...usa, rule_comprehension: e.target.value })}
              rows={2}
              placeholder="What rule did the participant describe after each condition?"
            />
          </label>
          <label>
            Fatigue
            <textarea
              value={usa.fatigue}
              onChange={(e) => setUsa({ ...usa, fatigue: e.target.value })}
              rows={2}
              placeholder="When did fatigue or disengagement appear?"
            />
          </label>
          <label>
            Task-length feedback
            <textarea
              value={usa.task_length_feedback}
              onChange={(e) => setUsa({ ...usa, task_length_feedback: e.target.value })}
              rows={2}
            />
          </label>
          <h4>Post-task questions</h4>
          {USABILITY_QUESTIONS.map((q) => (
            <label key={q} className="debrief">
              {q}
              <textarea
                value={usa.answers[q] ?? ''}
                onChange={(e) =>
                  setUsa({ ...usa, answers: { ...usa.answers, [q]: e.target.value } })
                }
                rows={2}
              />
            </label>
          ))}
          <label>
            Open comments
            <textarea
              value={usa.comments}
              onChange={(e) => setUsa({ ...usa, comments: e.target.value })}
              rows={3}
            />
          </label>
          <button type="button" onClick={() => void saveUsability()}>
            Save usability entry
          </button>
          {usabilityPilots.length > 0 && (
            <ul className="ma-history">
              {usabilityPilots
                .slice()
                .reverse()
                .map((u) => (
                  <li key={u.id}>
                    {u.participant_code} · practice {u.practice_attempts}× · first-pass{' '}
                    {u.passed_practice_first_attempt ? 'yes' : 'no'}
                    {u.condition_confusion ? ' · condition confusion' : ''}
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'issues' && (
        <div className="ma-panel">
          <h3>Issue register</h3>
          <p>High and critical issues must be resolved before acceptance can Pass.</p>
          <div className="ma-form-grid">
            <label>
              Severity
              <select
                value={issueDraft.severity}
                onChange={(e) =>
                  setIssueDraft({
                    ...issueDraft,
                    severity: e.target.value as ManualIssue['severity'],
                  })
                }
              >
                {(['low', 'moderate', 'high', 'critical'] as const).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Type
              <select
                value={issueDraft.type}
                onChange={(e) =>
                  setIssueDraft({ ...issueDraft, type: e.target.value as ManualIssue['type'] })
                }
              >
                {(
                  [
                    'timing',
                    'scoring',
                    'persistence',
                    'recovery',
                    'export',
                    'instruction',
                    'stimulus',
                    'usability',
                    'hardware',
                    'other',
                  ] as const
                ).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Title
            <input
              value={issueDraft.title}
              onChange={(e) => setIssueDraft({ ...issueDraft, title: e.target.value })}
            />
          </label>
          <label>
            Description
            <textarea
              value={issueDraft.description}
              onChange={(e) => setIssueDraft({ ...issueDraft, description: e.target.value })}
              rows={3}
            />
          </label>
          <label className="ma-inline">
            <input
              type="checkbox"
              checked={issueDraft.reproducible}
              onChange={(e) => setIssueDraft({ ...issueDraft, reproducible: e.target.checked })}
            />
            Reproducible
          </label>
          <div className="ma-form-grid">
            <label>
              Session ID
              <input
                value={issueDraft.session_id}
                onChange={(e) => setIssueDraft({ ...issueDraft, session_id: e.target.value })}
              />
            </label>
            <label>
              Trial IDs (comma-separated)
              <input
                value={issueDraft.trial_ids}
                onChange={(e) => setIssueDraft({ ...issueDraft, trial_ids: e.target.value })}
              />
            </label>
          </div>
          <button type="button" onClick={() => void saveIssue()}>
            Add issue
          </button>
          <ul className="ma-history">
            {issues.map((i) => (
              <li key={i.id}>
                <strong className={`ma-sev ma-sev--${i.severity}`}>
                  [{i.severity}/{i.type}]
                </strong>{' '}
                {i.title} — {i.status}
                {i.description ? ` — ${i.description}` : ''}
                {i.status === 'open' && (
                  <button
                    type="button"
                    className="btn--secondary ma-inline-btn"
                    onClick={() => void resolveIssue(i.id)}
                  >
                    Resolve
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === 'reports' && (
        <div className="ma-panel">
          <h3>Export artifacts</h3>
          <p>
            Writes JSON and Markdown under the app data exports folder: manual acceptance report,
            hardware matrix, camera log, usability summary, issue register, and pilot-readiness
            decision. Incomplete categories stay incomplete — nothing is auto-passed.
          </p>
          <ul className="ma-progress-list">
            <li>
              Overall status: <strong>{overall}</strong>
            </li>
            <li>Hardware runs logged: {acceptanceRuns.length}</li>
            <li>Camera segments: {cameraLogs.length}</li>
            <li>Usability pilots: {usabilityPilots.length}</li>
            <li>Issues: {issues.length} ({openBlocking.length} open high/critical)</li>
          </ul>
          <button type="button" onClick={() => void exportReports()}>
            Generate manual acceptance reports
          </button>
        </div>
      )}

      {statusMsg && (
        <p className="banner banner--ok" role="status">
          {statusMsg}
        </p>
      )}
    </section>
  );
}
