import { describe, expect, it } from 'vitest';
import { summarizeTiming } from '../src/validation/timing-summary.js';

describe('timing-summary module', () => {
  it('fails engineering gate when errors exceed one frame', () => {
    const s = summarizeTiming({
      refreshRateHz: 60,
      onsetTimingErrors: [2, 40, 50, 60, 70],
    });
    expect(s.engineering_pass_95_one_frame).toBe(false);
    expect(s.software_timestamps_only).toBe(true);
  });
});
