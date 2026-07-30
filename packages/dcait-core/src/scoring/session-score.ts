import { ISI_OPTIONS, type IsiMs } from '../constants.js';
import type { Condition, SessionMeta, TrialRecord } from '../schema/trial.js';
import { computeVigilanceAttention } from './attention.js';
import { computeImpulsivityScores } from './impulsivity.js';
import { postErrorSlowing } from './post-error-slowing.js';
import { summarizeReactionTimes } from './reaction-time.js';
import { criterionC, dPrime } from './signal-detection.js';
import { computeBlockSlopes, olsSlope, type SlopeSet } from './slopes.js';
import { evaluateValidity, type ValidityResult } from './validity.js';
import { VALID_RT_MAX_MS, VALID_RT_MIN_MS, getVersionManifest } from '../constants.js';
import type { MetricAudit, ScoringAudit } from './audit-types.js';
import { trialKey } from './audit-types.js';
import { adjustedFalseAlarmRate, adjustedHitRate, normsInv } from './signal-detection.js';


export interface ConditionScores {
  hits: number;
  omissions: number;
  falseAlarms: number;
  correctRejections: number;
  goHits: number;
  goOmissions: number;
  commissions: number;
  successfulInhibitions: number;
  hitRate: number | null;
  omissionRate: number | null;
  falseAlarmRate: number | null;
  commissionRate: number | null;
  goOmissionRate: number | null;
  dPrime: number | null;
  criterion: number | null;
  rt: ReturnType<typeof summarizeReactionTimes>;
  prematureCount: number;
  validTrialCount: number;
}

export interface BlockScore {
  blockNumber: number;
  omissionRate: number | null;
  commissionRate: number | null;
  medianRt: number | null;
  rtCv: number | null;
  prematureCount: number;
  dPrime: number | null;
  criterion: number | null;
}

export interface IsiScore {
  isiMs: IsiMs;
  medianRt: number | null;
  omissionRate: number | null;
  commissionRate: number | null;
  rtCv: number | null;
  dPrime: number | null;
}

export interface SessionScoreSummary {
  vigilance: ConditionScores;
  inhibition: ConditionScores;
  attention: ReturnType<typeof computeVigilanceAttention>;
  impulsivity: ReturnType<typeof computeImpulsivityScores>;
  postErrorSlowing: number | null;
  blockScores: { vigilance: BlockScore[]; inhibition: BlockScore[] };
  blockSlopes: { vigilance: SlopeSet; inhibition: SlopeSet };
  isiScores: { vigilance: IsiScore[]; inhibition: IsiScore[] };
  isiSlopes: { vigilance: SlopeSet; inhibition: SlopeSet };
  validity: ValidityResult;
}

function validRt(trial: TrialRecord): boolean {
  return (
    trial.response_made &&
    trial.reaction_time_ms !== null &&
    trial.reaction_time_ms >= VALID_RT_MIN_MS &&
    trial.reaction_time_ms <= VALID_RT_MAX_MS
  );
}

function scoreCondition(trials: TrialRecord[], condition: Condition): ConditionScores {
  const rows = trials.filter((t) => !t.is_practice && t.condition === condition);
  const targets = rows.filter((t) => t.critical_stimulus);
  const nontargets = rows.filter((t) => !t.critical_stimulus);

  const hits = rows.filter((t) => t.response_classification === 'hit').length;
  const omissions = rows.filter((t) => t.response_classification === 'omission').length;
  const falseAlarms = rows.filter((t) => t.response_classification === 'false_alarm').length;
  const correctRejections = rows.filter((t) => t.response_classification === 'correct_rejection').length;
  const goHits = rows.filter((t) => t.response_classification === 'go_hit').length;
  const goOmissions = rows.filter((t) => t.response_classification === 'go_omission').length;
  const commissions = rows.filter((t) => t.response_classification === 'no_go_commission').length;
  const successfulInhibitions = rows.filter(
    (t) => t.response_classification === 'successful_inhibition',
  ).length;

  // Inhibition SDT uses standard go/no-go mapping: hit = go_hit, FA = commission.
  const sdtHits = condition === 'vigilance' ? hits : goHits;
  const sdtTargets = condition === 'vigilance' ? targets.length : nontargets.length;
  const sdtFas = condition === 'vigilance' ? falseAlarms : commissions;
  const sdtNontargets = condition === 'vigilance' ? nontargets.length : targets.length;

  const rtValues = rows
    .filter((t) => {
      if (!validRt(t)) return false;
      if (condition === 'vigilance') return t.response_classification === 'hit';
      return t.response_classification === 'go_hit';
    })
    .map((t) => t.reaction_time_ms!);

  return {
    hits,
    omissions,
    falseAlarms,
    correctRejections,
    goHits,
    goOmissions,
    commissions,
    successfulInhibitions,
    hitRate: condition === 'vigilance'
      ? targets.length
        ? hits / targets.length
        : null
      : nontargets.length
        ? goHits / nontargets.length
        : null,
    omissionRate: condition === 'vigilance'
      ? targets.length
        ? omissions / targets.length
        : null
      : nontargets.length
        ? goOmissions / nontargets.length
        : null,
    falseAlarmRate: condition === 'vigilance'
      ? nontargets.length
        ? falseAlarms / nontargets.length
        : null
      : null,
    commissionRate: condition === 'inhibition'
      ? targets.length
        ? commissions / targets.length
        : null
      : null,
    goOmissionRate: condition === 'inhibition'
      ? nontargets.length
        ? goOmissions / nontargets.length
        : null
      : null,
    dPrime: sdtTargets && sdtNontargets ? dPrime(sdtHits, sdtTargets, sdtFas, sdtNontargets) : null,
    criterion: sdtTargets && sdtNontargets ? criterionC(sdtHits, sdtTargets, sdtFas, sdtNontargets) : null,
    rt: summarizeReactionTimes(rtValues),
    prematureCount: rows.filter((t) => t.premature_response).length,
    validTrialCount: rows.length,
  };
}

function scoreBlocks(trials: TrialRecord[], condition: Condition): BlockScore[] {
  const rows = trials.filter((t) => !t.is_practice && t.condition === condition);
  const blocks = [1, 2, 3, 4];
  return blocks.map((blockNumber) => {
    const blockTrials = rows.filter((t) => t.block_number === blockNumber);
    const targets = blockTrials.filter((t) => t.critical_stimulus);
    const nontargets = blockTrials.filter((t) => !t.critical_stimulus);
    const omissions = blockTrials.filter((t) =>
      condition === 'vigilance'
        ? t.response_classification === 'omission'
        : t.response_classification === 'go_omission',
    ).length;
    const commissions = blockTrials.filter((t) => t.response_classification === 'no_go_commission').length;
    const omissionDenom = condition === 'vigilance' ? targets.length : nontargets.length;
    const commissionDenom = targets.length;
    const rtValues = blockTrials
      .filter((t) => {
        if (!validRt(t)) return false;
        return condition === 'vigilance'
          ? t.response_classification === 'hit'
          : t.response_classification === 'go_hit';
      })
      .map((t) => t.reaction_time_ms!);
    const rt = summarizeReactionTimes(rtValues);
    const sdtHits =
      condition === 'vigilance'
        ? blockTrials.filter((t) => t.response_classification === 'hit').length
        : blockTrials.filter((t) => t.response_classification === 'go_hit').length;
    const sdtTargets = condition === 'vigilance' ? targets.length : nontargets.length;
    const sdtFas =
      condition === 'vigilance'
        ? blockTrials.filter((t) => t.response_classification === 'false_alarm').length
        : commissions;
    const sdtNontargets = condition === 'vigilance' ? nontargets.length : targets.length;

    return {
      blockNumber,
      omissionRate: omissionDenom ? omissions / omissionDenom : null,
      commissionRate: condition === 'inhibition' && commissionDenom ? commissions / commissionDenom : null,
      medianRt: rt.median,
      rtCv: rt.cv,
      prematureCount: blockTrials.filter((t) => t.premature_response).length,
      dPrime: sdtTargets && sdtNontargets ? dPrime(sdtHits, sdtTargets, sdtFas, sdtNontargets) : null,
      criterion: sdtTargets && sdtNontargets ? criterionC(sdtHits, sdtTargets, sdtFas, sdtNontargets) : null,
    };
  });
}

function scoreIsi(trials: TrialRecord[], condition: Condition): IsiScore[] {
  const rows = trials.filter((t) => !t.is_practice && t.condition === condition);
  return ISI_OPTIONS.map((isiMs) => {
    const subset = rows.filter((t) => t.interstimulus_interval === isiMs);
    const targets = subset.filter((t) => t.critical_stimulus);
    const nontargets = subset.filter((t) => !t.critical_stimulus);
    const omissions = subset.filter((t) =>
      condition === 'vigilance'
        ? t.response_classification === 'omission'
        : t.response_classification === 'go_omission',
    ).length;
    const commissions = subset.filter((t) => t.response_classification === 'no_go_commission').length;
    const omissionDenom = condition === 'vigilance' ? targets.length : nontargets.length;
    const rtValues = subset
      .filter((t) => {
        if (!validRt(t)) return false;
        return condition === 'vigilance'
          ? t.response_classification === 'hit'
          : t.response_classification === 'go_hit';
      })
      .map((t) => t.reaction_time_ms!);
    const rt = summarizeReactionTimes(rtValues);
    const sdtHits =
      condition === 'vigilance'
        ? subset.filter((t) => t.response_classification === 'hit').length
        : subset.filter((t) => t.response_classification === 'go_hit').length;
    const sdtTargets = condition === 'vigilance' ? targets.length : nontargets.length;
    const sdtFas =
      condition === 'vigilance'
        ? subset.filter((t) => t.response_classification === 'false_alarm').length
        : commissions;
    const sdtNontargets = condition === 'vigilance' ? nontargets.length : targets.length;
    return {
      isiMs,
      medianRt: rt.median,
      omissionRate: omissionDenom ? omissions / omissionDenom : null,
      commissionRate: condition === 'inhibition' && targets.length ? commissions / targets.length : null,
      rtCv: rt.cv,
      dPrime: sdtTargets && sdtNontargets ? dPrime(sdtHits, sdtTargets, sdtFas, sdtNontargets) : null,
    };
  });
}

function isiSlopeSet(isiScores: IsiScore[]): SlopeSet {
  const slope = (ys: Array<number | null>) => {
    const xs: number[] = [];
    const vals: number[] = [];
    isiScores.forEach((s, i) => {
      const y = ys[i];
      if (y !== null) {
        xs.push(s.isiMs);
        vals.push(y);
      }
    });
    return olsSlope(xs, vals);
  };
  return {
    medianRtSlope: slope(isiScores.map((s) => s.medianRt)),
    omissionSlope: slope(isiScores.map((s) => s.omissionRate)),
    commissionSlope: slope(isiScores.map((s) => s.commissionRate)),
    rtCvSlope: slope(isiScores.map((s) => s.rtCv)),
  };
}

export function scoreSession(
  session: SessionMeta,
  trials: TrialRecord[],
  extras?: {
    fullscreenExitCount?: number;
    keyboardUnavailable?: boolean;
    sequenceReconstructable?: boolean;
    dataCorrupt?: boolean;
  },
): SessionScoreSummary {
  return scoreSessionWithAudit(session, trials, extras).summary;
}

function stableHash(payload: unknown): string {
  const json = JSON.stringify(payload);
  let h = 2166136261;
  for (let i = 0; i < json.length; i += 1) {
    h ^= json.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function scoreSessionWithAudit(
  session: SessionMeta,
  trials: TrialRecord[],
  extras?: {
    fullscreenExitCount?: number;
    keyboardUnavailable?: boolean;
    sequenceReconstructable?: boolean;
    dataCorrupt?: boolean;
  },
): { summary: SessionScoreSummary; audit: ScoringAudit } {
  const vigilance = scoreCondition(trials, 'vigilance');
  const inhibition = scoreCondition(trials, 'inhibition');
  const blockV = scoreBlocks(trials, 'vigilance');
  const blockI = scoreBlocks(trials, 'inhibition');
  const isiV = scoreIsi(trials, 'vigilance');
  const isiI = scoreIsi(trials, 'inhibition');
  const attention = computeVigilanceAttention(trials);
  const impulsivity = computeImpulsivityScores(trials);
  const pes = postErrorSlowing(trials);
  const validity = evaluateValidity({
    session,
    trials,
    ...extras,
  });

  const summary: SessionScoreSummary = {
    vigilance,
    inhibition,
    attention,
    impulsivity,
    postErrorSlowing: pes,
    blockScores: { vigilance: blockV, inhibition: blockI },
    blockSlopes: {
      vigilance: computeBlockSlopes(blockV),
      inhibition: computeBlockSlopes(blockI),
    },
    isiScores: { vigilance: isiV, inhibition: isiI },
    isiSlopes: {
      vigilance: isiSlopeSet(isiV),
      inhibition: isiSlopeSet(isiI),
    },
    validity,
  };

  const scored = trials.filter((t) => !t.is_practice);
  const vig = scored.filter((t) => t.condition === 'vigilance');
  const vigTargets = vig.filter((t) => t.critical_stimulus);
  const vigNontargets = vig.filter((t) => !t.critical_stimulus);
  const vigHits = vigTargets.filter((t) => t.response_classification === 'hit');
  const vigFas = vigNontargets.filter((t) => t.response_classification === 'false_alarm');
  const vigOmit = vigTargets.filter((t) => t.response_classification === 'omission');
  const vigHitIds = vigHits.map(trialKey);
  const vigTargetIds = vigTargets.map(trialKey);
  const vigFaIds = vigFas.map(trialKey);
  const vigNtIds = vigNontargets.map(trialKey);

  const adjHr = vigTargets.length
    ? adjustedHitRate(vigHits.length, vigTargets.length)
    : null;
  const adjFar = vigNontargets.length
    ? adjustedFalseAlarmRate(vigFas.length, vigNontargets.length)
    : null;

  const metrics: MetricAudit[] = [
    {
      metric_id: 'vigilance.omissionRate',
      formula_id: 'omissions/targets',
      included_trial_ids: vigTargetIds,
      excluded_trial_ids: scored.filter((t) => t.condition !== 'vigilance' || !t.critical_stimulus).map(trialKey),
      exclusion_reasons: [],
      intermediates: {
        omissions: vigOmit.length,
        targets: vigTargets.length,
      },
      value: vigilance.omissionRate,
    },
    {
      metric_id: 'vigilance.dPrime',
      formula_id: 'z(adjHR)-z(adjFAR)',
      included_trial_ids: [...vigHitIds, ...vigFaIds],
      excluded_trial_ids: [],
      exclusion_reasons: [],
      intermediates: {
        hits: vigHits.length,
        targets: vigTargets.length,
        falseAlarms: vigFas.length,
        nontargets: vigNontargets.length,
        adjustedHitRate: adjHr,
        adjustedFalseAlarmRate: adjFar,
        zHit: adjHr !== null ? normsInv(adjHr) : null,
        zFa: adjFar !== null ? normsInv(adjFar) : null,
      },
      value: vigilance.dPrime,
    },
    {
      metric_id: 'vigilance.criterion',
      formula_id: '-0.5*(z(adjHR)+z(adjFAR))',
      included_trial_ids: [...vigTargetIds, ...vigNtIds],
      excluded_trial_ids: [],
      exclusion_reasons: [],
      intermediates: {
        adjustedHitRate: adjHr,
        adjustedFalseAlarmRate: adjFar,
      },
      value: vigilance.criterion,
    },
    {
      metric_id: 'vigilance.medianHitRt',
      formula_id: 'median(valid hit RT)',
      included_trial_ids: vigHits
        .filter(
          (t) =>
            t.reaction_time_ms !== null &&
            t.reaction_time_ms >= VALID_RT_MIN_MS &&
            t.reaction_time_ms <= VALID_RT_MAX_MS,
        )
        .map(trialKey),
      excluded_trial_ids: vigHits
        .filter(
          (t) =>
            t.reaction_time_ms === null ||
            t.reaction_time_ms < VALID_RT_MIN_MS ||
            t.reaction_time_ms > VALID_RT_MAX_MS,
        )
        .map(trialKey),
      exclusion_reasons: vigHits
        .filter(
          (t) =>
            t.reaction_time_ms === null ||
            t.reaction_time_ms < VALID_RT_MIN_MS ||
            t.reaction_time_ms > VALID_RT_MAX_MS,
        )
        .map((t) => ({
          trial_id: trialKey(t),
          reason: 'outside_valid_rt_window_or_missing',
        })),
      intermediates: { count: vigilance.rt.count },
      value: vigilance.rt.median,
    },
    {
      metric_id: 'inhibition.commissionRate',
      formula_id: 'commissions/nogo',
      included_trial_ids: scored
        .filter((t) => t.condition === 'inhibition' && t.critical_stimulus)
        .map(trialKey),
      excluded_trial_ids: [],
      exclusion_reasons: [],
      intermediates: {
        commissions: inhibition.commissions,
        noGo: scored.filter((t) => t.condition === 'inhibition' && t.critical_stimulus).length,
      },
      value: inhibition.commissionRate,
    },
    {
      metric_id: 'inhibition.postErrorSlowing',
      formula_id: 'median(RT after commission)-median(RT after successful inhibition)',
      included_trial_ids: scored.filter((t) => t.condition === 'inhibition').map(trialKey),
      excluded_trial_ids: [],
      exclusion_reasons: [],
      intermediates: {},
      value: pes,
    },
    {
      metric_id: 'validity.technicalValid',
      formula_id: 'no_technical_flags',
      included_trial_ids: scored.map(trialKey),
      excluded_trial_ids: [],
      exclusion_reasons: [],
      intermediates: { flagCount: validity.flags.length },
      value: validity.technicalValid,
    },
  ];

  const sortedTrials = [...scored].sort((a, b) => trialKey(a).localeCompare(trialKey(b)));
  const audit: ScoringAudit = {
    versions: getVersionManifest(),
    metrics,
    rescore_hash: stableHash({
      trials: sortedTrials.map((t) => ({
        id: trialKey(t),
        classification: t.response_classification,
        rt: t.reaction_time_ms,
        response_made: t.response_made,
        premature: t.premature_response,
        late: t.late_response,
      })),
      summary: {
        vigOm: vigilance.omissionRate,
        vigDp: vigilance.dPrime,
        vigC: vigilance.criterion,
        inhComm: inhibition.commissionRate,
        pes,
        tech: validity.technicalValid,
      },
    }),
    scored_at: new Date().toISOString(),
    disclaimer:
      'Scoring audit is an engineering traceability record. It is not psychometric validation or clinical interpretation.',
  };

  return { summary, audit };
}

