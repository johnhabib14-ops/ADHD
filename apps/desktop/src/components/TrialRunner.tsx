import { useEffect, useRef } from 'react';
import {
  STIMULUS_DURATION_MS,
  VALID_RT_MAX_MS,
  classifyTrial,
  type Condition,
  type ConditionOrder,
  type TrialPlan,
  type TrialRecord,
  ASSESSMENT_VERSION,
  TASK_VERSION,
} from '@dcait/core';
import { StimulusView } from './StimulusView';
import { cameraMarkerEnabled, validationModeEnabled } from '../lib/validation-flags';

export interface TrialRunnerProps {
  plans: TrialPlan[];
  condition: Condition;
  conditionOrder: ConditionOrder;
  sessionId: string;
  randomSeed: number;
  isPractice: boolean;
  applicationState: string;
  focusStatus: 'focused' | 'blurred';
  displayRefreshRate: number | null;
  operatingSystem: string | null;
  deviceInformation: string | null;
  sessionTimestamp: string;
  /** 1-based first block to run (for resume); filters plans */
  startBlockNumber?: number;
  onTrialComplete: (trial: TrialRecord, events: Array<Record<string, unknown>>) => void;
  onBlockComplete: (blockNumber: number, trials: TrialRecord[], events: Array<Record<string, unknown>>) => void;
  onAllComplete: (trials: TrialRecord[], events: Array<Record<string, unknown>>) => void;
}

interface RuntimeTrial {
  plan: TrialPlan;
  responseMade: boolean;
  responseTimestamp: number | null;
  reactionTimeMs: number | null;
  repeatedCount: number;
  plannedOnset: number | null;
  actualOnset: number | null;
  offset: number | null;
  frameIntervalMs: number | null;
  longFrame: boolean;
}

export function TrialRunner(props: TrialRunnerProps) {
  const {
    plans,
    condition,
    onTrialComplete,
    onBlockComplete,
    onAllComplete,
  } = props;

  const indexRef = useRef(0);
  const runningRef = useRef(false);
  const stimulusVisibleRef = useRef(false);
  const currentRef = useRef<RuntimeTrial | null>(null);
  const completedRef = useRef<TrialRecord[]>([]);
  const blockBufferRef = useRef<TrialRecord[]>([]);
  const eventsRef = useRef<Array<Record<string, unknown>>>([]);
  const showRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLDivElement | null>(null);
  const markerRef = useRef<HTMLDivElement | null>(null);
  const lastFrameRef = useRef<number | null>(null);
  const allEventsRef = useRef<Array<Record<string, unknown>>>([]);

  const activePlans =
    props.startBlockNumber && props.startBlockNumber > 1
      ? plans.filter((p) => p.blockNumber >= props.startBlockNumber!)
      : plans;

  useEffect(() => {
    runningRef.current = true;
    indexRef.current = 0;
    completedRef.current = [];
    blockBufferRef.current = [];
    allEventsRef.current = [];
    const showMarker = cameraMarkerEnabled();
    const validation = validationModeEnabled();
    const frameMs =
      props.displayRefreshRate && props.displayRefreshRate > 0
        ? 1000 / props.displayRefreshRate
        : 1000 / 60;

    const setVisible = (visible: boolean, plan: TrialPlan | null) => {
      stimulusVisibleRef.current = visible;
      const root = showRef.current;
      if (!root) return;
      root.replaceChildren();
      if (visible && plan) {
        root.innerHTML = svgMarkup(plan.stimulusShape, plan.stimulusInternalFeature);
      }
      if (markerRef.current) {
        markerRef.current.style.opacity = showMarker && visible ? '1' : '0';
      }
    };

    const finishTrial = (_now: number) => {
      const cur = currentRef.current;
      if (!cur) return;
      const rt =
        cur.responseMade && cur.actualOnset !== null && cur.responseTimestamp !== null
          ? cur.responseTimestamp - cur.actualOnset
          : null;
      cur.reactionTimeMs = rt;
      const classified = classifyTrial({
        condition,
        critical: cur.plan.critical,
        expectedResponse: cur.plan.expectedResponse,
        responseMade: cur.responseMade,
        reactionTimeMs: rt,
      });

      const trialEvents = eventsRef.current.splice(0);
      if (validation) {
        trialEvents.push({
          event_type: 'timing_diagnostics',
          condition,
          trial_number: cur.plan.trialNumber,
          timestamp_ms: performance.now(),
          frame_interval_ms: cur.frameIntervalMs,
          long_frame: cur.longFrame,
          dropped_frame_indicator: cur.longFrame,
        });
      }
      allEventsRef.current.push(...trialEvents);

      const record: TrialRecord = {
        participant_id: null,
        session_id: props.sessionId,
        assessment_version: ASSESSMENT_VERSION,
        task_version: TASK_VERSION,
        condition,
        condition_order: props.conditionOrder,
        random_seed: props.randomSeed,
        block_number: cur.plan.blockNumber,
        trial_number: cur.plan.trialNumber,
        trial_number_within_block: cur.plan.trialNumberWithinBlock,
        is_practice: props.isPractice,
        stimulus_id: cur.plan.stimulusId,
        stimulus_shape: cur.plan.stimulusShape,
        stimulus_internal_feature: cur.plan.stimulusInternalFeature,
        critical_stimulus: cur.plan.critical,
        target_status: cur.plan.expectedResponse,
        trial_type: cur.plan.trialType,
        planned_onset_time: cur.plannedOnset,
        actual_onset_time: cur.actualOnset,
        onset_timing_error:
          cur.plannedOnset !== null && cur.actualOnset !== null
            ? cur.actualOnset - cur.plannedOnset
            : null,
        stimulus_offset_time: cur.offset,
        interstimulus_interval: cur.plan.isiMs,
        expected_response: cur.plan.expectedResponse,
        response_made: cur.responseMade,
        response_key: cur.responseMade ? ' ' : null,
        response_timestamp: cur.responseTimestamp,
        reaction_time_ms: rt,
        response_classification: classified.classification,
        accuracy: classified.accuracy,
        premature_response: classified.premature,
        late_response: classified.late || (rt !== null && rt > VALID_RT_MAX_MS),
        repeated_response: cur.repeatedCount > 0,
        repeated_response_count: cur.repeatedCount,
        focus_status: props.focusStatus,
        application_state: props.applicationState,
        display_refresh_rate: props.displayRefreshRate,
        operating_system: props.operatingSystem,
        device_information: props.deviceInformation,
        keyboard_information: 'Space',
        session_timestamp: props.sessionTimestamp,
      };

      completedRef.current.push(record);
      blockBufferRef.current.push(record);
      onTrialComplete(record, trialEvents);

      if (!props.isPractice && cur.plan.trialNumberWithinBlock === 50) {
        onBlockComplete(cur.plan.blockNumber, [...blockBufferRef.current], [...allEventsRef.current]);
        blockBufferRef.current = [];
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      if (e.repeat) return;
      e.preventDefault();
      const cur = currentRef.current;
      if (!cur || cur.actualOnset === null) return;
      const now = performance.now();
      if (!cur.responseMade) {
        cur.responseMade = true;
        cur.responseTimestamp = now;
        eventsRef.current.push({
          event_type: 'keydown',
          condition,
          trial_number: cur.plan.trialNumber,
          timestamp_ms: now,
        });
      } else {
        cur.repeatedCount += 1;
        eventsRef.current.push({
          event_type: 'keydown_repeat_extra',
          condition,
          timestamp_ms: now,
          trial_number: cur.plan.trialNumber,
        });
      }
    };

    window.addEventListener('keydown', onKeyDown, { capture: true });

    let sessionStart = performance.now() + 800;
    let plannedCursor = sessionStart;

    const runNext = () => {
      if (!runningRef.current) return;
      if (indexRef.current >= activePlans.length) {
        onAllComplete([...completedRef.current], [...allEventsRef.current]);
        return;
      }
      const plan = activePlans[indexRef.current];
      indexRef.current += 1;
      const plannedOnset = plannedCursor;
      currentRef.current = {
        plan,
        responseMade: false,
        responseTimestamp: null,
        reactionTimeMs: null,
        repeatedCount: 0,
        plannedOnset,
        actualOnset: null,
        offset: null,
        frameIntervalMs: null,
        longFrame: false,
      };

      const waitForOnset = () => {
        requestAnimationFrame((now) => {
          if (!runningRef.current) return;
          if (lastFrameRef.current !== null) {
            const interval = now - lastFrameRef.current;
            const cur = currentRef.current;
            if (cur && now >= plannedOnset) {
              cur.frameIntervalMs = interval;
              cur.longFrame = interval > frameMs * 1.5;
            }
          }
          lastFrameRef.current = now;
          if (now < plannedOnset) {
            waitForOnset();
            return;
          }
          const cur = currentRef.current!;
          cur.actualOnset = now;
          setVisible(true, plan);
          eventsRef.current.push({
            event_type: 'stimulus_onset',
            condition,
            trial_number: plan.trialNumber,
            timestamp_ms: now,
            planned_onset_time: plannedOnset,
          });
          if (labelRef.current) {
            labelRef.current.textContent = props.isPractice
              ? `Practice ${plan.trialNumberWithinBlock}/${activePlans.length}`
              : `Block ${plan.blockNumber} · Trial ${plan.trialNumberWithinBlock}/50`;
          }

          const hideAt = now + STIMULUS_DURATION_MS;
          const waitHide = () => {
            requestAnimationFrame((t) => {
              if (!runningRef.current) return;
              if (t < hideAt) {
                waitHide();
                return;
              }
              cur.offset = t;
              setVisible(false, null);
            });
          };
          waitHide();

          const endAt = plannedOnset + plan.isiMs;
          plannedCursor = endAt;
          const waitEnd = () => {
            requestAnimationFrame((t) => {
              if (!runningRef.current) return;
              if (t < endAt) {
                waitEnd();
                return;
              }
              finishTrial(t);
              runNext();
            });
          };
          waitEnd();
        });
      };
      waitForOnset();
    };

    runNext();

    return () => {
      runningRef.current = false;
      window.removeEventListener('keydown', onKeyDown, { capture: true });
    };
    // Intentionally mount-once per plans identity
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plans, condition, props.startBlockNumber]);

  return (
    <div className="trial-runner">
      <div
        ref={markerRef}
        className="camera-onset-marker"
        aria-hidden
        style={{ opacity: 0 }}
      />
      <div ref={labelRef} className="trial-meta" />
      <div ref={showRef} className="stimulus-stage" />
      <StimulusView shape="circle" feature="dot" visible={false} />
    </div>
  );
}

function svgMarkup(shape: string, feature: string): string {
  const stroke = 4;
  let shapeEl = '';
  if (shape === 'circle') shapeEl = `<circle cx="50" cy="50" r="36" fill="none" stroke="#111" stroke-width="${stroke}" />`;
  if (shape === 'square') shapeEl = `<rect x="18" y="18" width="64" height="64" fill="none" stroke="#111" stroke-width="${stroke}" />`;
  if (shape === 'triangle') shapeEl = `<polygon points="50,16 84,84 16,84" fill="none" stroke="#111" stroke-width="${stroke}" />`;
  if (shape === 'diamond') shapeEl = `<polygon points="50,14 86,50 50,86 14,50" fill="none" stroke="#111" stroke-width="${stroke}" />`;
  const feat =
    feature === 'dot'
      ? `<circle cx="50" cy="50" r="6" fill="#111" />`
      : `<line x1="50" y1="32" x2="50" y2="68" stroke="#111" stroke-width="${stroke}" />`;
  return `<svg width="140" height="140" viewBox="0 0 100 100">${shapeEl}${feat}</svg>`;
}
