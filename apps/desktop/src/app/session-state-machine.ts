import type { Condition, ConditionOrder, SessionState } from '@dcait/core';

export function firstCondition(order: ConditionOrder): Condition {
  return order === 'vigilance_first' ? 'vigilance' : 'inhibition';
}

export function secondCondition(order: ConditionOrder): Condition {
  return order === 'vigilance_first' ? 'inhibition' : 'vigilance';
}

export function practiceStateFor(condition: Condition): SessionState {
  return condition === 'vigilance' ? 'vigilance_practice' : 'inhibition_practice';
}

export function activeStateFor(condition: Condition): SessionState {
  return condition === 'vigilance' ? 'vigilance_active' : 'inhibition_active';
}

export function nextAfterPracticePass(
  _order: ConditionOrder,
  current: SessionState,
): SessionState {
  if (current === 'vigilance_practice') return 'vigilance_active';
  if (current === 'inhibition_practice') return 'inhibition_active';
  return current;
}

export function nextAfterConditionComplete(
  order: ConditionOrder,
  completed: Condition,
): SessionState {
  const first = firstCondition(order);
  if (completed === first) return 'break';
  return 'scoring';
}

export function nextAfterBreak(order: ConditionOrder): SessionState {
  return practiceStateFor(secondCondition(order));
}

export function isPracticeState(state: SessionState): boolean {
  return state === 'vigilance_practice' || state === 'inhibition_practice';
}

export function isActiveState(state: SessionState): boolean {
  return state === 'vigilance_active' || state === 'inhibition_active';
}

export function conditionFromState(state: SessionState): Condition | null {
  if (state.startsWith('vigilance')) return 'vigilance';
  if (state.startsWith('inhibition')) return 'inhibition';
  return null;
}
