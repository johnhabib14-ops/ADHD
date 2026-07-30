import { describe, expect, it } from 'vitest';
import { validateGeneratorScale } from '../src/validation/generator-suite.js';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '../../..');

describe('generator scale validation (1000 sessions)', () => {
  it('passes all invariants and writes report', () => {
    const report = validateGeneratorScale(1000);
    const outDir = join(root, 'docs/validation/reports');
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, 'generator-1000.json'), `${JSON.stringify(report, null, 2)}\n`);
    if (!report.passed) {
      console.error(report.failures.slice(0, 20));
    }
    expect(report.passed).toBe(true);
    expect(report.sessions_checked).toBe(1000);
    expect(Math.abs(report.condition_order_vigilance_first - 500)).toBeLessThanOrEqual(20);
  }, 120_000);
});
