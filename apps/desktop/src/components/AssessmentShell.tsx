import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ASSESSMENT_VERSION,
  DEFAULT_CRITICAL_STIMULUS_ID,
  DATABASE_SCHEMA_VERSION,
  GENERATOR_VERSION,
  PRACTICE_MAX_ATTEMPTS,
  PRACTICE_MAX_PREMATURE,
  PRACTICE_MIN_CORRECT,
  REPORT_VERSION,
  SCORING_VERSION,
  TASK_VERSION,
  VALIDITY_RULES_VERSION,
  assignConditionOrder,
  buildJsonArchive,
  dataDictionaryMarkdown,
  generateConditionTrials,
  generatePracticeTrials,
  reconcileExports,
  resolveResumeState,
  scoreSessionWithAudit,
  buildIntegritySummary,
  toCsv,
  type Condition,
  type ConditionOrder,
  type ScoringAudit,
  type SessionMeta,
  type SessionScoreSummary,
  type SessionState,
  type TrialRecord,
  type IntegritySummary,
} from '@dcait/core';
import {
  conditionFromState,
  firstCondition,
  isActiveState,
  isPracticeState,
  nextAfterBreak,
  nextAfterConditionComplete,
  nextAfterPracticePass,
  practiceStateFor,
} from '../app/session-state-machine';
import { useFocusMonitor } from '../hooks/useFocusMonitor';
import { useFullscreen } from '../hooks/useFullscreen';
import { useHighResTimer } from '../hooks/useHighResTimer';
import { useKeyboardLock } from '../hooks/useKeyboardLock';
import * as api from '../lib/tauri-api';
import { validationModeEnabled } from '../lib/validation-flags';
import { BrandMark } from './brand/BrandMark';
import { BreakScreen } from './BreakScreen';
import { DeviceCheck } from './DeviceCheck';
import { Instructions } from './Instructions';
import { IntegritySummaryPanel } from './IntegritySummaryPanel';
import { ManualAcceptanceDashboard } from './ManualAcceptanceDashboard';
import { ReportView } from './ReportView';
import { TimingDiagnostics } from './TimingDiagnostics';
import { TrialInspector } from './TrialInspector';
import { TrialRunner } from './TrialRunner';

function evaluatePractice(trials: TrialRecord[]): boolean {
  const correct = trials.filter((t) => t.accuracy).length;
  const premature = trials.filter((t) => t.premature_response).length;
  const hasCriticalCorrect = trials.some(
    (t) => t.critical_stimulus && t.accuracy,
  );
  const hasNoncriticalCorrect = trials.some(
    (t) => !t.critical_stimulus && t.accuracy,
  );
  return (
    correct >= PRACTICE_MIN_CORRECT &&
    premature <= PRACTICE_MAX_PREMATURE &&
    hasCriticalCorrect &&
    hasNoncriticalCorrect
  );
}

export function AssessmentShell() {
  const [state, setState] = useState<SessionState>('not_started');
  const [session, setSession] = useState<SessionMeta | null>(null);
  const [allTrials, setAllTrials] = useState<TrialRecord[]>([]);
  const [scores, setScores] = useState<SessionScoreSummary | null>(null);
  const [audit, setAudit] = useState<ScoringAudit | null>(null);
  const [integrity, setIntegrity] = useState<IntegritySummary | null>(null);
  const [sessionEvents, setSessionEvents] = useState<Array<Record<string, unknown>>>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [instructionCondition, setInstructionCondition] = useState<Condition | null>(null);
  const [startBlockNumber, setStartBlockNumber] = useState<number | undefined>(undefined);
  const [showInspector, setShowInspector] = useState(false);
  const [showAcceptance, setShowAcceptance] = useState(false);
  const [buildLabel, setBuildLabel] = useState('validation build');
  const validation = validationModeEnabled();

  useEffect(() => {
    if (!validation) return;
    void api.getBuildIdentity().then((b) => {
      setBuildLabel(
        `Validation build · ${b.git_commit.slice(0, 10)}${b.git_dirty ? ' · DIRTY' : ''}`,
      );
    });
  }, [validation]);

  const { refreshRate, estimateRefreshRate } = useHighResTimer();
  const { enter, exitCount } = useFullscreen();
  const lockActive = isPracticeState(state) || isActiveState(state);
  useKeyboardLock(lockActive);
  const { focusStatus } = useFocusMonitor(lockActive);

  const plans = useMemo(() => {
    if (!session) return null;
    const seed = session.random_seed;
    const critical = session.critical_stimulus_id;
    return {
      vigilance: generateConditionTrials({ seed, condition: 'vigilance', criticalStimulusId: critical }),
      inhibition: generateConditionTrials({
        seed: seed ^ 0x0dc41,
        condition: 'inhibition',
        criticalStimulusId: critical,
      }),
      vigilancePractice: generatePracticeTrials({
        seed,
        condition: 'vigilance',
        criticalStimulusId: critical,
      }),
      inhibitionPractice: generatePracticeTrials({
        seed,
        condition: 'inhibition',
        criticalStimulusId: critical,
      }),
    };
  }, [session]);

  const beginSession = useCallback(async () => {
    const device = await api.getDeviceInformation();
    const seq = await api.getNextSessionSequence();
    const order = assignConditionOrder(seq) as ConditionOrder;
    const seed = (Date.now() ^ (Math.floor(Math.random() * 1e9) >>> 0)) >>> 0;
    const hz = refreshRate ?? (await estimateRefreshRate());
    const row = await api.createSession({
      participant_id: null,
      assessment_version: ASSESSMENT_VERSION,
      task_version: TASK_VERSION,
      condition_order: order,
      random_seed: seed,
      critical_stimulus_id: DEFAULT_CRITICAL_STIMULUS_ID,
      session_sequence: seq,
      display_refresh_rate: hz,
      operating_system: device.operating_system,
      device_information: device.device_information,
      keyboard_information: 'Space',
    });
    const meta: SessionMeta = {
      session_id: row.session_id,
      participant_id: row.participant_id,
      assessment_version: row.assessment_version,
      task_version: row.task_version,
      generator_version: GENERATOR_VERSION,
      scoring_version: SCORING_VERSION,
      validity_rules_version: VALIDITY_RULES_VERSION,
      report_version: REPORT_VERSION,
      database_schema_version: DATABASE_SCHEMA_VERSION,
      condition_order: row.condition_order as ConditionOrder,
      random_seed: row.random_seed,
      critical_stimulus_id: row.critical_stimulus_id,
      state: 'device_check',
      technical_valid: true,
      completion_status: 'incomplete',
      practice_attempts_vigilance: 0,
      practice_attempts_inhibition: 0,
      instruction_comprehension_flag: false,
      display_refresh_rate: row.display_refresh_rate,
      operating_system: row.operating_system,
      device_information: row.device_information,
      keyboard_information: row.keyboard_information,
      session_timestamp: row.created_at,
      session_sequence: row.session_sequence,
    };
    setSession(meta);
    setState('device_check');
  }, [estimateRefreshRate, refreshRate]);

  const goInstructions = useCallback(async () => {
    if (!session) return;
    await enter();
    const first = firstCondition(session.condition_order);
    setInstructionCondition(first);
    setState('instructions');
    await api.updateSessionState({ session_id: session.session_id, new_state: 'instructions' });
  }, [enter, session]);

  const startPractice = useCallback(async () => {
    if (!session || !instructionCondition) return;
    const next = practiceStateFor(instructionCondition);
    setState(next);
    await api.updateSessionState({ session_id: session.session_id, new_state: next });
  }, [instructionCondition, session]);

  const persistBlock = useCallback(
    async (
      condition: Condition,
      blockNumber: number,
      trials: TrialRecord[],
      events: Array<Record<string, unknown>>,
    ) => {
      if (!session) return;
      await api.saveBlockCheckpoint({
        session_id: session.session_id,
        condition,
        block_number: blockNumber,
        trials: trials.map((t) => ({
          trial_id: crypto.randomUUID(),
          session_id: t.session_id,
          condition: t.condition,
          block_number: t.block_number,
          trial_number: t.trial_number,
          trial_number_within_block: t.trial_number_within_block,
          is_practice: t.is_practice,
          stimulus_id: t.stimulus_id,
          stimulus_shape: t.stimulus_shape,
          stimulus_internal_feature: t.stimulus_internal_feature,
          critical_stimulus: t.critical_stimulus,
          target_status: t.target_status,
          trial_type: t.trial_type,
          planned_onset_time: t.planned_onset_time,
          actual_onset_time: t.actual_onset_time,
          onset_timing_error: t.onset_timing_error,
          stimulus_offset_time: t.stimulus_offset_time,
          interstimulus_interval: t.interstimulus_interval,
          expected_response: t.expected_response,
          response_made: t.response_made,
          response_key: t.response_key,
          response_timestamp: t.response_timestamp,
          reaction_time_ms: t.reaction_time_ms,
          response_classification: t.response_classification,
          accuracy: t.accuracy,
          premature_response: t.premature_response,
          late_response: t.late_response,
          repeated_response: t.repeated_response,
          repeated_response_count: t.repeated_response_count,
          focus_status: t.focus_status,
          application_state: t.application_state,
          payload_json: JSON.stringify(t),
        })),
        events: events.map((e) => ({
          event_id: crypto.randomUUID(),
          trial_id: null,
          session_id: session.session_id,
          event_type: String(e.event_type ?? 'event'),
          timestamp_ms: Number(e.timestamp_ms ?? 0),
          payload_json: JSON.stringify(e),
        })),
      });
    },
    [session],
  );

  const onPracticeComplete = useCallback(
    async (trials: TrialRecord[]) => {
      if (!session) return;
      const condition = conditionFromState(state);
      if (!condition) return;
      const passed = evaluatePractice(trials);
      const attemptsKey =
        condition === 'vigilance' ? 'practice_attempts_vigilance' : 'practice_attempts_inhibition';
      const attempts = (session[attemptsKey] ?? 0) + 1;
      const updated = { ...session, [attemptsKey]: attempts };
      setSession(updated);
      setAllTrials((prev) => [...prev, ...trials]);

      if (passed) {
        setMessage(null);
        const next = nextAfterPracticePass(session.condition_order, state);
        setState(next);
        await api.updateSessionState({
          session_id: session.session_id,
          new_state: next,
          [attemptsKey]: attempts,
        });
        return;
      }

      if (attempts >= PRACTICE_MAX_ATTEMPTS) {
        setMessage('Practice was not passed after three attempts. Session ended.');
        const invalidSession = {
          ...updated,
          instruction_comprehension_flag: true,
          completion_status: 'invalid' as const,
          state: 'invalid' as const,
        };
        setSession(invalidSession);
        setState('invalid');
        await api.updateSessionState({
          session_id: session.session_id,
          new_state: 'invalid',
          completion_status: 'invalid',
          instruction_comprehension_flag: true,
          [attemptsKey]: attempts,
        });
        return;
      }

      setMessage(`Practice not passed (${attempts}/${PRACTICE_MAX_ATTEMPTS}). Try again.`);
      await api.updateSessionState({
        session_id: session.session_id,
        new_state: state,
        [attemptsKey]: attempts,
      });
      // remount practice by toggling state
      setState('instructions');
      setInstructionCondition(condition);
    },
    [session, state],
  );

  const onActiveComplete = useCallback(
    async (trials: TrialRecord[], events: Array<Record<string, unknown>>) => {
      if (!session) return;
      const condition = conditionFromState(state);
      if (!condition) return;
      const merged = [...allTrials, ...trials];
      setAllTrials(merged);
      setSessionEvents((prev) => [...prev, ...events]);
      setStartBlockNumber(undefined);
      const next = nextAfterConditionComplete(session.condition_order, condition);
      if (next === 'break') {
        setState('break');
        await api.updateSessionState({ session_id: session.session_id, new_state: 'break' });
        return;
      }
      setState('scoring');
      await api.updateSessionState({ session_id: session.session_id, new_state: 'scoring' });
      const meta: SessionMeta = {
        ...session,
        state: 'scoring',
        completion_status: 'completed',
      };
      const { summary, audit: scoredAudit } = scoreSessionWithAudit(meta, merged, {
        fullscreenExitCount: exitCount,
      });
      const integritySummary = buildIntegritySummary({
        session: meta,
        trials: merged,
        scores: summary,
        audit: scoredAudit,
      });
      setScores(summary);
      setAudit(scoredAudit);
      setIntegrity(integritySummary);
      if (integritySummary.hard_failure) {
        setMessage(`Integrity HARD FAILURE: ${integritySummary.failure_reasons.join('; ')}`);
      }
      await api.saveScores(session.session_id, JSON.stringify({ summary, audit: scoredAudit, integrity: integritySummary }));
      await api.updateSessionState({
        session_id: session.session_id,
        new_state: 'completed',
        completion_status: 'completed',
        technical_valid: summary.validity.technicalValid,
      });
      setSession({ ...meta, state: 'completed', technical_valid: summary.validity.technicalValid });
      setState('completed');
    },
    [allTrials, exitCount, session, state],
  );

  const onBreakDone = useCallback(async () => {
    if (!session) return;
    const second = nextAfterBreak(session.condition_order);
    const cond = conditionFromState(second)!;
    setInstructionCondition(cond);
    setState('instructions');
    await api.updateSessionState({ session_id: session.session_id, new_state: 'instructions' });
  }, [session]);

  const exportData = useCallback(async () => {
    if (!session || !scores) return;
    const scored = allTrials.filter((t) => !t.is_practice);
    const trialCsv = toCsv(scored as unknown as Array<Record<string, unknown>>);
    const blockRows = [
      ...scores.blockScores.vigilance.map((b) => ({
        condition: 'vigilance',
        ...b,
      })),
      ...scores.blockScores.inhibition.map((b) => ({
        condition: 'inhibition',
        ...b,
      })),
    ];
    const blockCsv = toCsv(blockRows as unknown as Array<Record<string, unknown>>);
    const sessionCsv = toCsv([
      {
        session_id: session.session_id,
        condition_order: session.condition_order,
        random_seed: session.random_seed,
        technical_valid: scores.validity.technicalValid,
        generator_version: GENERATOR_VERSION,
        scoring_version: SCORING_VERSION,
      },
    ]);
    const archive = buildJsonArchive(session, allTrials, scores, sessionEvents, audit ?? undefined);
    const reconcile = reconcileExports({
      sqliteTrials: allTrials,
      archive,
      trialCsv,
      session,
      reportScores: scores,
    });
    if (!reconcile.ok) {
      setMessage(`Export reconciliation FAILED: ${JSON.stringify(reconcile.mismatches.slice(0, 3))}`);
    }
    const path = await api.exportSessionBundle({
      sessionId: session.session_id,
      trialCsv,
      blockCsv,
      sessionCsv,
      jsonArchive: JSON.stringify(archive, null, 2),
      dataDictionary: dataDictionaryMarkdown(),
      scoringAudit: audit ? JSON.stringify(audit, null, 2) : '',
      directory: null,
    });
    setMessage(
      reconcile.ok
        ? `Exported to ${path} (reconciliation PASS)`
        : `Exported to ${path} (reconciliation FAIL — see notes)`,
    );
  }, [allTrials, audit, scores, session, sessionEvents]);

  if (state === 'not_started') {
    return (
      <section className="panel panel--hero">
        <BrandMark variant="hero" />
        <p className="hero-tagline">
          Offline research instrument for sustained attention and response control — two focused
          conditions, one clear session.
        </p>
        <div className="hero-meta" aria-label="Session highlights">
          <span className="meta-chip">Attention</span>
          <span className="meta-chip">Inhibition</span>
          <span className="meta-chip">Offline</span>
          <span className="meta-chip">Pilot v0.1</span>
        </div>
        {validation && (
          <div
            className={`banner validation-banner${buildLabel.includes('DIRTY') ? ' validation-banner--dirty' : ''}`}
          >
            <div>{buildLabel}</div>
            <div className="validation-stamps">
              assessment {ASSESSMENT_VERSION} · task {TASK_VERSION} · generator{' '}
              {GENERATOR_VERSION} · scoring {SCORING_VERSION} · validity{' '}
              {VALIDITY_RULES_VERSION} · report {REPORT_VERSION} · db{' '}
              {DATABASE_SCHEMA_VERSION}
            </div>
            <div className="validation-stamps">
              Administrator tooling only — do not use a dirty tree for formal acceptance.
            </div>
          </div>
        )}
        <div className="row row--center">
          <button type="button" className="btn--large" onClick={() => void beginSession()}>
            Start new session
          </button>
          <button
            type="button"
            className="btn--secondary"
            onClick={() => {
              void (async () => {
                const incomplete = await api.listIncompleteSessions();
                if (!incomplete.length) {
                  setMessage('No incomplete sessions found.');
                  return;
                }
                const loaded = await api.loadSession(incomplete[0].session_id);
                const row = loaded.session;
                const completedBlocks = (loaded.completed_blocks ?? []).map(([condition, block_number]) => ({
                  condition,
                  block_number,
                }));
                const integrityCheck = await api.reconcileSessionIntegrity(row.session_id);
                if (integrityCheck && integrityCheck.ok === false) {
                  setMessage(`Session integrity failed: ${integrityCheck.detail ?? 'corrupt'}`);
                  return;
                }
                const meta: SessionMeta = {
                  session_id: row.session_id,
                  participant_id: row.participant_id,
                  assessment_version: row.assessment_version,
                  task_version: row.task_version,
                  generator_version: GENERATOR_VERSION,
                  scoring_version: SCORING_VERSION,
                  validity_rules_version: VALIDITY_RULES_VERSION,
                  report_version: REPORT_VERSION,
                  database_schema_version: DATABASE_SCHEMA_VERSION,
                  condition_order: row.condition_order as ConditionOrder,
                  random_seed: row.random_seed,
                  critical_stimulus_id: row.critical_stimulus_id,
                  state: row.state as SessionState,
                  technical_valid: row.technical_valid === 1,
                  completion_status: row.completion_status as SessionMeta['completion_status'],
                  practice_attempts_vigilance: row.practice_attempts_vigilance,
                  practice_attempts_inhibition: row.practice_attempts_inhibition,
                  instruction_comprehension_flag: row.instruction_comprehension_flag === 1,
                  display_refresh_rate: row.display_refresh_rate,
                  operating_system: row.operating_system,
                  device_information: row.device_information,
                  keyboard_information: row.keyboard_information,
                  session_timestamp: row.created_at,
                  session_sequence: row.session_sequence,
                };
                const plan = resolveResumeState({
                  savedState: row.state as SessionState,
                  completionStatus: row.completion_status,
                  conditionOrder: row.condition_order as ConditionOrder,
                  completedBlocks,
                });
                if (!plan.resumable) {
                  setMessage(plan.reason);
                  return;
                }
                setSession(meta);
                setAllTrials((loaded.trials as TrialRecord[]) ?? []);
                setInstructionCondition(plan.instructionCondition);
                setStartBlockNumber(plan.nextBlockInCondition ?? undefined);
                setState(plan.nextState);
                setMessage(
                  `Resumed ${row.session_id.slice(0, 8)}… — ${plan.reason} (${completedBlocks.length} blocks checkpointed)`,
                );
              })();
            }}
          >
            Resume last incomplete
          </button>
          {validation && (
            <button type="button" className="btn--ghost" onClick={() => setShowAcceptance(true)}>
              Manual acceptance
            </button>
          )}
        </div>
        {message && <p className="banner banner--spaced">{message}</p>}
        {showAcceptance && <ManualAcceptanceDashboard onClose={() => setShowAcceptance(false)} />}
      </section>
    );
  }

  if (state === 'device_check') {
    return (
      <DeviceCheck
        refreshRate={refreshRate}
        os={session?.operating_system ?? 'unknown'}
        onEstimate={estimateRefreshRate}
        onReady={() => void goInstructions()}
      />
    );
  }

  if (state === 'instructions' && instructionCondition) {
    return (
      <Instructions
        condition={instructionCondition}
        criticalStimulusId={session?.critical_stimulus_id ?? DEFAULT_CRITICAL_STIMULUS_ID}
        onContinue={() => void startPractice()}
      />
    );
  }

  if (state === 'break') {
    return <BreakScreen onDone={() => void onBreakDone()} />;
  }

  if ((isPracticeState(state) || isActiveState(state)) && session && plans) {
    const condition = conditionFromState(state)!;
    const isPractice = isPracticeState(state);
    const currentPlans = isPractice
      ? condition === 'vigilance'
        ? plans.vigilancePractice
        : plans.inhibitionPractice
      : condition === 'vigilance'
        ? plans.vigilance
        : plans.inhibition;

    return (
      <div className="runner-wrap">
        {message && <p className="banner">{message}</p>}
        <TrialRunner
          key={`${state}-${session[condition === 'vigilance' ? 'practice_attempts_vigilance' : 'practice_attempts_inhibition']}-${startBlockNumber ?? 0}`}
          plans={currentPlans}
          condition={condition}
          conditionOrder={session.condition_order}
          sessionId={session.session_id}
          randomSeed={session.random_seed}
          isPractice={isPractice}
          applicationState={state}
          focusStatus={focusStatus === 'blurred' ? 'blurred' : 'focused'}
          displayRefreshRate={session.display_refresh_rate}
          operatingSystem={session.operating_system}
          deviceInformation={session.device_information}
          sessionTimestamp={session.session_timestamp}
          startBlockNumber={!isPractice ? startBlockNumber : undefined}
          onTrialComplete={(_trial, events) => {
            setSessionEvents((prev) => [...prev, ...events]);
          }}
          onBlockComplete={(blockNumber, trials, events) => {
            void persistBlock(condition, blockNumber, trials, events);
          }}
          onAllComplete={(trials, events) => {
            if (isPractice) void onPracticeComplete(trials);
            else void onActiveComplete(trials, events);
          }}
        />
      </div>
    );
  }

  if (state === 'completed' && session && scores) {
    if (showInspector) {
      return (
        <TrialInspector
          trials={allTrials}
          events={sessionEvents}
          refreshRateHz={session.display_refresh_rate}
          onClose={() => setShowInspector(false)}
        />
      );
    }
    return (
      <div className="session-stack">
        {message && <p className="banner">{message}</p>}
        <ReportView
          session={session}
          scores={scores}
          trials={allTrials}
          audit={validation ? audit ?? undefined : undefined}
          onExport={() => void exportData()}
        />
        {validation && (
          <>
            {integrity && <IntegritySummaryPanel integrity={integrity} />}
            <TimingDiagnostics
              onsetErrors={allTrials.filter((t) => !t.is_practice).map((t) => t.onset_timing_error)}
              refreshRateHz={session.display_refresh_rate}
              longFrameCount={sessionEvents.filter((e) => e.long_frame === true).length}
            />
            <div className="session-stack__actions">
              <button type="button" onClick={() => setShowInspector(true)}>
                Inspect raw trials
              </button>
              <button type="button" onClick={() => setShowAcceptance(true)}>
                Manual acceptance
              </button>
            </div>
            {showAcceptance && (
              <ManualAcceptanceDashboard
                onClose={() => setShowAcceptance(false)}
                lastIntegrityHardFailure={integrity?.hard_failure === true}
              />
            )}
          </>
        )}
      </div>
    );
  }

  if (state === 'invalid') {
    return (
      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="panel-kicker">Session stopped</span>
            <h1>Session ended</h1>
          </div>
          <BrandMark variant="compact" />
        </div>
        <p className="lead">{message ?? 'Administration stopped due to practice failure.'}</p>
        <p>Practice data were saved. No interpretive scores were produced.</p>
      </section>
    );
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <span className="panel-kicker">Please wait</span>
          <h1>Preparing session</h1>
          <p className="lead panel-loading">
            {validation ? `Loading state: ${state}` : 'Getting the next step ready…'}
          </p>
        </div>
        <BrandMark variant="compact" />
      </div>
    </section>
  );
}
