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
  type ManualIssue,
  type FrozenManifest,
} from '@dcait/core';
import { useEffect, useMemo, useState } from 'react';
import * as api from '../lib/tauri-api';
import { FROZEN_BUILD_MANIFEST as frozenManifest } from '../lib/frozen-manifest';
interface Props {
  onClose: () => void;
}

type Tab = 'dashboard' | 'hardware' | 'camera' | 'usability' | 'issues' | 'reports';

export function ManualAcceptanceDashboard({ onClose }: Props) {
  const [tab, setTab] = useState<Tab>('dashboard');
  const [build, setBuild] = useState(() => createBuildIdentity({ gitDirty: true }));
  const [reviewer, setReviewer] = useState('');
  const [deviceMeta, setDeviceMeta] = useState({
    laptop_model: '',
    operating_system: '',
    display_refresh_rate_hz: '',
    keyboard_type: '',
  });
  const [categoryCompletions, setCategoryCompletions] = useState<Record<string, number>>({});
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [runNotes, setRunNotes] = useState('');
  const [runPass, setRunPass] = useState(true);
  const [acceptanceRuns, setAcceptanceRuns] = useState<unknown[]>([]);
  const [cameraLogs, setCameraLogs] = useState<unknown[]>([]);
  const [usabilityPilots, setUsabilityPilots] = useState<unknown[]>([]);
  const [issues, setIssues] = useState<ManualIssue[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [integrityFailures, setIntegrityFailures] = useState(0);

  // Camera form
  const [cam, setCam] = useState({
    segment_number: 1,
    condition: 'vigilance',
    block: 1,
    trial_range: '',
    recording_device: '',
    frame_rate: 240,
    observations: '',
  });

  // Usability form
  const [usa, setUsa] = useState({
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
  });

  // Issue form
  const [issueDraft, setIssueDraft] = useState({
    severity: 'moderate' as ManualIssue['severity'],
    type: 'usability' as ManualIssue['type'],
    title: '',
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
        operating_system: device.operating_system,
      }));
      const stored = await api.loadManualAcceptanceState();
      if (stored) {
        setCategoryCompletions(
          (stored.categoryCompletions as Record<string, number> | undefined) ?? {},
        );
        setAcceptanceRuns((stored.acceptanceRuns as unknown[]) ?? []);
        setCameraLogs((stored.cameraLogs as unknown[]) ?? []);
        setUsabilityPilots((stored.usabilityPilots as unknown[]) ?? []);
        setIssues((stored.issues as ManualIssue[]) ?? []);
        setIntegrityFailures((stored.integrityHardFailures as number | undefined) ?? 0);
      }
    })();
  }, []);

  const frozen = frozenManifest as FrozenManifest;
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
    [categoryCompletions, issues, cameraLogs.length, usabilityPilots.length, formal.allowed, integrityFailures],
  );

  const persist = async (next?: {
    categoryCompletions?: Record<string, number>;
    acceptanceRuns?: unknown[];
    cameraLogs?: unknown[];
    usabilityPilots?: unknown[];
    issues?: ManualIssue[];
    integrityHardFailures?: number;
  }) => {
    const payload = {
      categoryCompletions: next?.categoryCompletions ?? categoryCompletions,
      acceptanceRuns: next?.acceptanceRuns ?? acceptanceRuns,
      cameraLogs: next?.cameraLogs ?? cameraLogs,
      usabilityPilots: next?.usabilityPilots ?? usabilityPilots,
      issues: next?.issues ?? issues,
      integrityHardFailures: next?.integrityHardFailures ?? integrityFailures,
      build,
      updated_at: new Date().toISOString(),
    };
    await api.saveManualAcceptanceState(payload);
  };

  const saveHardwareRun = async () => {
    if (!reviewer.trim()) {
      setStatusMsg('Reviewer name required');
      return;
    }
    if (!selectedCategories.length) {
      setStatusMsg('Select at least one category this run satisfies');
      return;
    }
    if (!runPass && !formal.allowed) {
      // still allow recording failures
    }
    const run = {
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
    await api.saveAcceptanceRun(run);
    setStatusMsg(
      formal.allowed
        ? `Saved hardware run (${selectedCategories.join(', ')})`
        : `Saved exploratory run — formal Passed blocked: ${formal.reasons.join('; ')}`,
    );
    setSelectedCategories([]);
    setRunNotes('');
  };

  const saveCamera = async () => {
    const entry = {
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
    setStatusMsg('Camera segment saved');
  };

  const saveUsability = async () => {
    if (!usa.participant_code.trim()) {
      setStatusMsg('Participant code required (no other PII)');
      return;
    }
    const entry = {
      id: crypto.randomUUID(),
      ...usa,
      reviewer,
      recorded_at: new Date().toISOString(),
    };
    const next = [...usabilityPilots, entry];
    setUsabilityPilots(next);
    await persist({ usabilityPilots: next });
    setStatusMsg('Usability pilot entry saved');
  };

  const saveIssue = async () => {
    if (!issueDraft.title.trim()) {
      setStatusMsg('Issue title required');
      return;
    }
    const entry: ManualIssue = {
      id: crypto.randomUUID(),
      severity: issueDraft.severity,
      type: issueDraft.type,
      title: issueDraft.title,
      reproducible: issueDraft.reproducible,
      status: 'open',
      session_id: issueDraft.session_id || undefined,
      trial_ids: issueDraft.trial_ids
        ? issueDraft.trial_ids.split(',').map((s) => s.trim()).filter(Boolean)
        : undefined,
    };
    const next = [...issues, entry];
    setIssues(next);
    await persist({ issues: next });
    setStatusMsg('Issue recorded');
    setIssueDraft((d) => ({ ...d, title: '', session_id: '', trial_ids: '' }));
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
    <section className="panel acceptance-dash">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2>Manual acceptance dashboard</h2>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
      <div className="banner validation-banner">
        Validation build · {build.frozen_tag} · commit {build.git_commit.slice(0, 10)}
        {build.git_dirty ? ' · DIRTY' : ''} · status <strong>{overall}</strong>
      </div>
      {!formal.allowed && (
        <p className="banner">
          Formal Passed status blocked: {formal.reasons.join('; ')}
        </p>
      )}
      {drifts.length > 0 && (
        <p className="banner">
          Version drift vs freeze — start a new validation cycle:{' '}
          {drifts.map((d) => `${d.field}(${d.expected}→${d.actual})`).join(', ')}
        </p>
      )}
      <p className="disclaimer">
        Administrator tooling only. Entries are never auto-marked passed. Not psychometric
        validation.
      </p>

      <div className="row">
        {(
          [
            ['dashboard', 'Dashboard'],
            ['hardware', 'Hardware matrix'],
            ['camera', 'Camera log'],
            ['usability', 'Usability'],
            ['issues', 'Issues'],
            ['reports', 'Reports'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      <label>
        Reviewer{' '}
        <input value={reviewer} onChange={(e) => setReviewer(e.target.value)} />
      </label>
      <div className="row">
        <label>
          Laptop model{' '}
          <input
            value={deviceMeta.laptop_model}
            onChange={(e) => setDeviceMeta({ ...deviceMeta, laptop_model: e.target.value })}
          />
        </label>
        <label>
          Refresh Hz{' '}
          <input
            value={deviceMeta.display_refresh_rate_hz}
            onChange={(e) =>
              setDeviceMeta({ ...deviceMeta, display_refresh_rate_hz: e.target.value })
            }
          />
        </label>
        <label>
          Keyboard{' '}
          <input
            value={deviceMeta.keyboard_type}
            onChange={(e) => setDeviceMeta({ ...deviceMeta, keyboard_type: e.target.value })}
          />
        </label>
      </div>

      {tab === 'dashboard' && (
        <div>
          <h3>Overall: {overall}</h3>
          <ul>
            {progress.map((p) => (
              <li key={p.id}>
                {p.satisfied ? '✓' : '○'} {p.label}: {p.completedRuns}/{p.minRuns}
              </li>
            ))}
          </ul>
          <p>
            Camera segments: {cameraLogs.length}/6 · Usability pilots: {usabilityPilots.length}/5 ·
            Open high/critical:{' '}
            {issues.filter((i) => i.status === 'open' && (i.severity === 'high' || i.severity === 'critical')).length}
            · Integrity hard failures recorded: {integrityFailures}
          </p>
          <label>
            Integrity hard-failure count (from completed runs){' '}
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
        </div>
      )}

      {tab === 'hardware' && (
        <div>
          <h3>Hardware acceptance run</h3>
          <p>One administration may satisfy multiple categories.</p>
          <div className="filters">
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
                />{' '}
                {c.label}
              </label>
            ))}
          </div>
          <div className="row">
            <label>
              <input type="radio" checked={runPass} onChange={() => setRunPass(true)} /> Pass
            </label>
            <label>
              <input type="radio" checked={!runPass} onChange={() => setRunPass(false)} /> Fail
            </label>
          </div>
          <textarea
            placeholder="Notes / session id / observations"
            value={runNotes}
            onChange={(e) => setRunNotes(e.target.value)}
          />
          <button type="button" onClick={() => void saveHardwareRun()}>
            Save hardware run
          </button>
        </div>
      )}

      {tab === 'camera' && (
        <div>
          <h3>240 fps camera segment</h3>
          <p className="disclaimer">
            Do not infer physical display latency from software timestamps.
          </p>
          <div className="row">
            <label>
              Segment{' '}
              <input
                type="number"
                value={cam.segment_number}
                onChange={(e) => setCam({ ...cam, segment_number: Number(e.target.value) })}
              />
            </label>
            <label>
              Condition{' '}
              <select
                value={cam.condition}
                onChange={(e) => setCam({ ...cam, condition: e.target.value })}
              >
                <option value="vigilance">vigilance</option>
                <option value="inhibition">inhibition</option>
              </select>
            </label>
            <label>
              Block{' '}
              <input
                type="number"
                value={cam.block}
                onChange={(e) => setCam({ ...cam, block: Number(e.target.value) })}
              />
            </label>
            <label>
              FPS{' '}
              <input
                type="number"
                value={cam.frame_rate}
                onChange={(e) => setCam({ ...cam, frame_rate: Number(e.target.value) })}
              />
            </label>
          </div>
          <label>
            Trial range{' '}
            <input
              value={cam.trial_range}
              onChange={(e) => setCam({ ...cam, trial_range: e.target.value })}
            />
          </label>
          <label>
            Recording device{' '}
            <input
              value={cam.recording_device}
              onChange={(e) => setCam({ ...cam, recording_device: e.target.value })}
            />
          </label>
          <textarea
            placeholder="Observations (missing presentations, stalls, marker/stimulus mismatch, etc.)"
            value={cam.observations}
            onChange={(e) => setCam({ ...cam, observations: e.target.value })}
          />
          <button type="button" onClick={() => void saveCamera()}>
            Save camera segment
          </button>
          <p>Logged segments: {cameraLogs.length}</p>
        </div>
      )}

      {tab === 'usability' && (
        <div>
          <h3>Usability pilot (participant code only)</h3>
          <label>
            Participant code{' '}
            <input
              value={usa.participant_code}
              onChange={(e) => setUsa({ ...usa, participant_code: e.target.value })}
            />
          </label>
          <label>
            Practice attempts{' '}
            <input
              type="number"
              value={usa.practice_attempts}
              onChange={(e) => setUsa({ ...usa, practice_attempts: Number(e.target.value) })}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={usa.passed_practice_first_attempt}
              onChange={(e) =>
                setUsa({ ...usa, passed_practice_first_attempt: e.target.checked })
              }
            />{' '}
            Passed practice first attempt
          </label>
          <label>
            <input
              type="checkbox"
              checked={usa.condition_confusion}
              onChange={(e) => setUsa({ ...usa, condition_confusion: e.target.checked })}
            />{' '}
            Confused active condition after practice
          </label>
          <label>
            <input
              type="checkbox"
              checked={usa.visual_discrimination_problems}
              onChange={(e) =>
                setUsa({ ...usa, visual_discrimination_problems: e.target.checked })
              }
            />{' '}
            Visual discrimination problems
          </label>
          <label>
            <input
              type="checkbox"
              checked={usa.accidental_responses}
              onChange={(e) => setUsa({ ...usa, accidental_responses: e.target.checked })}
            />{' '}
            Accidental responses
          </label>
          <label>
            <input
              type="checkbox"
              checked={usa.discomfort}
              onChange={(e) => setUsa({ ...usa, discomfort: e.target.checked })}
            />{' '}
            Physical discomfort
          </label>
          <label>
            <input
              type="checkbox"
              checked={usa.technical_interruptions}
              onChange={(e) => setUsa({ ...usa, technical_interruptions: e.target.checked })}
            />{' '}
            Technical interruptions
          </label>
          {USABILITY_QUESTIONS.map((q) => (
            <label key={q} className="debrief">
              {q}
              <textarea
                value={usa.answers[q] ?? ''}
                onChange={(e) =>
                  setUsa({ ...usa, answers: { ...usa.answers, [q]: e.target.value } })
                }
              />
            </label>
          ))}
          <textarea
            placeholder="Open comments"
            value={usa.comments}
            onChange={(e) => setUsa({ ...usa, comments: e.target.value })}
          />
          <button type="button" onClick={() => void saveUsability()}>
            Save usability entry
          </button>
          <p>Pilots logged: {usabilityPilots.length}</p>
        </div>
      )}

      {tab === 'issues' && (
        <div>
          <h3>Issue register</h3>
          <div className="row">
            <label>
              Severity{' '}
              <select
                value={issueDraft.severity}
                onChange={(e) =>
                  setIssueDraft({
                    ...issueDraft,
                    severity: e.target.value as ManualIssue['severity'],
                  })
                }
              >
                {['low', 'moderate', 'high', 'critical'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Type{' '}
              <select
                value={issueDraft.type}
                onChange={(e) =>
                  setIssueDraft({ ...issueDraft, type: e.target.value as ManualIssue['type'] })
                }
              >
                {[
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
                ].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Title{' '}
            <input
              value={issueDraft.title}
              onChange={(e) => setIssueDraft({ ...issueDraft, title: e.target.value })}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={issueDraft.reproducible}
              onChange={(e) => setIssueDraft({ ...issueDraft, reproducible: e.target.checked })}
            />{' '}
            Reproducible
          </label>
          <label>
            Session ID{' '}
            <input
              value={issueDraft.session_id}
              onChange={(e) => setIssueDraft({ ...issueDraft, session_id: e.target.value })}
            />
          </label>
          <label>
            Trial IDs (comma-separated){' '}
            <input
              value={issueDraft.trial_ids}
              onChange={(e) => setIssueDraft({ ...issueDraft, trial_ids: e.target.value })}
            />
          </label>
          <button type="button" onClick={() => void saveIssue()}>
            Add issue
          </button>
          <ul>
            {issues.map((i) => (
              <li key={i.id}>
                [{i.severity}/{i.type}] {i.title} — {i.status}
                {i.status === 'open' && (
                  <button type="button" onClick={() => void resolveIssue(i.id)}>
                    Resolve
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === 'reports' && (
        <div>
          <h3>Export artifacts</h3>
          <p>
            Writes JSON + markdown under the app data exports folder. Incomplete categories remain
            incomplete — nothing is auto-passed.
          </p>
          <button type="button" onClick={() => void exportReports()}>
            Generate manual acceptance reports
          </button>
        </div>
      )}

      {statusMsg && <p className="banner">{statusMsg}</p>}
    </section>
  );
}
