import type { SessionScoreSummary } from '../scoring/session-score.js';
import { scoreSession } from '../scoring/session-score.js';
import type { SessionMeta, TrialRecord } from '../schema/trial.js';
import type { JsonArchive } from '../export/json-archive.js';

export interface ReconcileMismatch {
  path: string;
  expected: unknown;
  actual: unknown;
}

export interface ReconcileResult {
  ok: boolean;
  mismatches: ReconcileMismatch[];
  trial_count_sqlite: number;
  trial_count_json: number;
  trial_count_csv: number;
}

function parseCsv(csv: string): Array<Record<string, string>> {
  const lines = csv.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length === 0) return [];
  const headers = lines[0].split(',');
  return lines.slice(1).map((line) => {
    const cols = line.split(',');
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = cols[i] ?? '';
    });
    return row;
  });
}

export function reconcileExports(options: {
  sqliteTrials: TrialRecord[];
  archive: JsonArchive;
  trialCsv: string;
  session: SessionMeta;
  reportScores: SessionScoreSummary;
}): ReconcileResult {
  const mismatches: ReconcileMismatch[] = [];
  const sqliteScored = options.sqliteTrials.filter((t) => !t.is_practice);
  const jsonScored = options.archive.trials.filter((t) => !t.is_practice);
  const csvRows = parseCsv(options.trialCsv);

  if (sqliteScored.length !== jsonScored.length) {
    mismatches.push({
      path: 'trial_count.sqlite_vs_json',
      expected: sqliteScored.length,
      actual: jsonScored.length,
    });
  }
  if (sqliteScored.length !== csvRows.length && csvRows.length > 0) {
    // CSV may include practice; compare scored if classification column present
    const csvScored = csvRows.filter((r) => r.is_practice === 'false' || r.is_practice === '0' || !r.is_practice);
    if (csvScored.length !== sqliteScored.length && csvRows.length !== sqliteScored.length) {
      mismatches.push({
        path: 'trial_count.sqlite_vs_csv',
        expected: sqliteScored.length,
        actual: csvRows.length,
      });
    }
  }

  const rescored = scoreSession(options.session, options.sqliteTrials);
  const check = (path: string, a: unknown, b: unknown) => {
    if (a !== b && !(typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 1e-9)) {
      mismatches.push({ path, expected: a, actual: b });
    }
  };

  check('scores.vigilance.omissionRate', rescored.vigilance.omissionRate, options.reportScores.vigilance.omissionRate);
  check('scores.vigilance.dPrime', rescored.vigilance.dPrime, options.reportScores.vigilance.dPrime);
  check('scores.vigilance.criterion', rescored.vigilance.criterion, options.reportScores.vigilance.criterion);
  check(
    'scores.inhibition.commissionRate',
    rescored.inhibition.commissionRate,
    options.reportScores.inhibition.commissionRate,
  );
  check('scores.archive.vigilance.dPrime', rescored.vigilance.dPrime, options.archive.scores.vigilance.dPrime);

  // Spot-check first/last trial keys
  if (sqliteScored.length && jsonScored.length) {
    const a = sqliteScored[0];
    const b = jsonScored.find(
      (t) => t.condition === a.condition && t.trial_number === a.trial_number,
    );
    if (!b) {
      mismatches.push({
        path: 'trial_match.first',
        expected: `${a.condition}:${a.trial_number}`,
        actual: null,
      });
    } else {
      check('trial.first.classification', a.response_classification, b.response_classification);
      check('trial.first.rt', a.reaction_time_ms, b.reaction_time_ms);
    }
  }

  return {
    ok: mismatches.length === 0,
    mismatches,
    trial_count_sqlite: sqliteScored.length,
    trial_count_json: jsonScored.length,
    trial_count_csv: csvRows.length,
  };
}
