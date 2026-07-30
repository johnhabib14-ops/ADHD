import { VALID_RT_MAX_MS, VALID_RT_MIN_MS } from '../constants.js';
import type {
  Condition,
  InhibitionClassification,
  ResponseClassification,
  VigilanceClassification,
} from '../schema/trial.js';

export interface ClassifyInput {
  condition: Condition;
  critical: boolean;
  expectedResponse: boolean;
  responseMade: boolean;
  reactionTimeMs: number | null;
}

export interface ClassifyResult {
  classification: ResponseClassification;
  accuracy: boolean;
  premature: boolean;
  late: boolean;
}

export function classifyReactionTimeBounds(rt: number | null): {
  premature: boolean;
  late: boolean;
  validWindow: boolean;
} {
  if (rt === null) {
    return { premature: false, late: false, validWindow: false };
  }
  const premature = rt < VALID_RT_MIN_MS;
  const late = rt > VALID_RT_MAX_MS;
  const validWindow = !premature && !late;
  return { premature, late, validWindow };
}

export function classifyTrial(input: ClassifyInput): ClassifyResult {
  const { premature, late } = classifyReactionTimeBounds(input.reactionTimeMs);

  if (input.condition === 'vigilance') {
    let classification: VigilanceClassification;
    if (input.critical) {
      classification = input.responseMade ? 'hit' : 'omission';
    } else {
      classification = input.responseMade ? 'false_alarm' : 'correct_rejection';
    }
    const accuracy =
      (input.expectedResponse && input.responseMade) ||
      (!input.expectedResponse && !input.responseMade);
    return { classification, accuracy, premature, late };
  }

  let classification: InhibitionClassification;
  if (input.critical) {
    classification = input.responseMade ? 'no_go_commission' : 'successful_inhibition';
  } else {
    classification = input.responseMade ? 'go_hit' : 'go_omission';
  }
  const accuracy =
    (input.expectedResponse && input.responseMade) ||
    (!input.expectedResponse && !input.responseMade);
  return { classification, accuracy, premature, late };
}
