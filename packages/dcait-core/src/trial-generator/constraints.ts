import {
  MAX_CONSECUTIVE_CRITICAL,
  MAX_CONSECUTIVE_NONCRITICAL,
  type IsiMs,
} from '../constants.js';

export interface SequenceSlot {
  critical: boolean;
  isiMs: IsiMs;
}

export function violatesConsecutiveLimits(slots: SequenceSlot[]): boolean {
  let critRun = 0;
  let nonRun = 0;
  for (const slot of slots) {
    if (slot.critical) {
      critRun += 1;
      nonRun = 0;
      if (critRun > MAX_CONSECUTIVE_CRITICAL) return true;
    } else {
      nonRun += 1;
      critRun = 0;
      if (nonRun > MAX_CONSECUTIVE_NONCRITICAL) return true;
    }
  }
  return false;
}

export function countCriticalByIsi(slots: SequenceSlot[]): Record<IsiMs, number> {
  const counts: Record<IsiMs, number> = { 1000: 0, 1500: 0, 2200: 0 };
  for (const slot of slots) {
    if (slot.critical) counts[slot.isiMs] += 1;
  }
  return counts;
}

/** Critical trials should not cluster only in first or last 10 of a 50-trial block. */
export function criticalPositionSkewed(slots: SequenceSlot[]): boolean {
  const indices = slots
    .map((s, i) => (s.critical ? i : -1))
    .filter((i) => i >= 0);
  if (indices.length === 0) return false;
  const early = indices.filter((i) => i < 10).length;
  const late = indices.filter((i) => i >= 40).length;
  return early >= 8 || late >= 8;
}
