import type { Condition, ConditionOrder } from '../schema/trial.js';

export function firstCondition(order: ConditionOrder): Condition {
  return order === 'vigilance_first' ? 'vigilance' : 'inhibition';
}

export function secondCondition(order: ConditionOrder): Condition {
  return order === 'vigilance_first' ? 'inhibition' : 'vigilance';
}
