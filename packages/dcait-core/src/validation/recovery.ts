import type { Condition, SessionState } from '../schema/trial.js';
import { firstCondition, secondCondition } from './resume-helpers.js';

export interface CompletedBlock {
  condition: string;
  block_number: number;
}

export interface ResumePlan {
  resumable: boolean;
  reason: string;
  nextState: SessionState;
  instructionCondition: Condition | null;
  skipBlocks: CompletedBlock[];
  /** Within an active condition, first incomplete block number (1-4), or null if condition done. */
  nextBlockInCondition: number | null;
  activeCondition: Condition | null;
}

/**
 * Determine how to resume an incomplete session without duplicating completed blocks.
 */
export function resolveResumeState(options: {
  savedState: SessionState;
  completionStatus: string;
  conditionOrder: 'vigilance_first' | 'inhibition_first';
  completedBlocks: CompletedBlock[];
}): ResumePlan {
  const { savedState, completionStatus, conditionOrder, completedBlocks } = options;

  if (completionStatus === 'invalid' || completionStatus === 'aborted') {
    return {
      resumable: false,
      reason: `Session is ${completionStatus} and is not resumable`,
      nextState: savedState === 'invalid' || savedState === 'aborted' ? savedState : 'invalid',
      instructionCondition: null,
      skipBlocks: completedBlocks,
      nextBlockInCondition: null,
      activeCondition: null,
    };
  }

  if (completionStatus === 'completed' || savedState === 'completed' || savedState === 'scoring') {
    return {
      resumable: false,
      reason: 'Session already completed',
      nextState: 'completed',
      instructionCondition: null,
      skipBlocks: completedBlocks,
      nextBlockInCondition: null,
      activeCondition: null,
    };
  }

  const first = firstCondition(conditionOrder);
  const second = secondCondition(conditionOrder);

  const done = (condition: Condition, block: number) =>
    completedBlocks.some((b) => b.condition === condition && b.block_number === block);

  const nextIncompleteBlock = (condition: Condition): number | null => {
    for (let b = 1; b <= 4; b += 1) {
      if (!done(condition, b)) return b;
    }
    return null;
  };

  const firstComplete = nextIncompleteBlock(first) === null;
  const secondComplete = nextIncompleteBlock(second) === null;

  if (savedState === 'break' || (firstComplete && !secondComplete && savedState.includes(first))) {
    return {
      resumable: true,
      reason: 'First condition complete; resume at break or second-condition instructions',
      nextState: savedState === 'break' ? 'break' : 'instructions',
      instructionCondition: second,
      skipBlocks: completedBlocks,
      nextBlockInCondition: nextIncompleteBlock(second),
      activeCondition: null,
    };
  }

  if (savedState.endsWith('_active') || savedState.endsWith('_practice')) {
    const condition: Condition = savedState.startsWith('vigilance') ? 'vigilance' : 'inhibition';
    const nextBlock = savedState.endsWith('_practice') ? 1 : nextIncompleteBlock(condition);
    if (savedState.endsWith('_active') && nextBlock === null) {
      // Active condition finished all blocks
      if (condition === first) {
        return {
          resumable: true,
          reason: 'Active condition finished; proceed to break',
          nextState: 'break',
          instructionCondition: second,
          skipBlocks: completedBlocks,
          nextBlockInCondition: nextIncompleteBlock(second),
          activeCondition: null,
        };
      }
      return {
        resumable: true,
        reason: 'Both conditions complete; proceed to scoring',
        nextState: 'scoring',
        instructionCondition: null,
        skipBlocks: completedBlocks,
        nextBlockInCondition: null,
        activeCondition: null,
      };
    }
    return {
      resumable: true,
      reason: `Resume ${savedState}`,
      nextState: savedState,
      instructionCondition: condition,
      skipBlocks: completedBlocks,
      nextBlockInCondition: nextBlock,
      activeCondition: condition,
    };
  }

  if (savedState === 'instructions' || savedState === 'device_check' || savedState === 'not_started') {
    return {
      resumable: true,
      reason: `Resume from ${savedState}`,
      nextState: savedState === 'not_started' ? 'device_check' : savedState,
      instructionCondition: firstComplete ? second : first,
      skipBlocks: completedBlocks,
      nextBlockInCondition: nextIncompleteBlock(firstComplete ? second : first),
      activeCondition: null,
    };
  }

  return {
    resumable: true,
    reason: `Resume saved state ${savedState}`,
    nextState: savedState,
    instructionCondition: first,
    skipBlocks: completedBlocks,
    nextBlockInCondition: nextIncompleteBlock(first),
    activeCondition: null,
  };
}
