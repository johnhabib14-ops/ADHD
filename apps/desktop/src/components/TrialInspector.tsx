import { useMemo, useState } from 'react';
import type { TrialRecord } from '@dcait/core';

interface Props {
  trials: TrialRecord[];
  events?: Array<Record<string, unknown>>;
  refreshRateHz?: number | null;
  onClose: () => void;
}

export function TrialInspector({ trials, events = [], refreshRateHz, onClose }: Props) {
  const [condition, setCondition] = useState<'all' | 'vigilance' | 'inhibition'>('all');
  const [block, setBlock] = useState<string>('all');
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [premature, setPremature] = useState(false);
  const [late, setLate] = useState(false);
  const [repeated, setRepeated] = useState(false);
  const [focusLoss, setFocusLoss] = useState(false);
  const [timingAnomaly, setTimingAnomaly] = useState(false);
  const [selected, setSelected] = useState<TrialRecord | null>(null);

  const frameMs = refreshRateHz && refreshRateHz > 0 ? 1000 / refreshRateHz : 16.67;

  const filtered = useMemo(() => {
    return trials.filter((t) => {
      if (t.is_practice) return false;
      if (condition !== 'all' && t.condition !== condition) return false;
      if (block !== 'all' && String(t.block_number) !== block) return false;
      if (onlyErrors && t.accuracy !== false) return false;
      if (premature && !t.premature_response) return false;
      if (late && !t.late_response) return false;
      if (repeated && !t.repeated_response) return false;
      if (focusLoss && t.focus_status !== 'blurred') return false;
      if (
        timingAnomaly &&
        !(t.onset_timing_error !== null && Math.abs(t.onset_timing_error) > frameMs)
      ) {
        return false;
      }
      return true;
    });
  }, [trials, condition, block, onlyErrors, premature, late, repeated, focusLoss, timingAnomaly, frameMs]);

  const selectedEvents = selected
    ? events.filter(
        (e) =>
          e.trial_number === selected.trial_number && e.condition === selected.condition,
      )
    : [];

  return (
    <section className="panel inspector">
      <div className="panel-header">
        <div>
          <span className="panel-kicker">Engineering</span>
          <h2>Raw trial inspection</h2>
        </div>
        <button type="button" className="btn--secondary" onClick={onClose}>
          Close
        </button>
      </div>
      <p className="disclaimer">Engineering inspection only — no clinical interpretation.</p>
      <div className="row filters">
        <label>
          Condition{' '}
          <select value={condition} onChange={(e) => setCondition(e.target.value as typeof condition)}>
            <option value="all">all</option>
            <option value="vigilance">vigilance</option>
            <option value="inhibition">inhibition</option>
          </select>
        </label>
        <label>
          Block{' '}
          <select value={block} onChange={(e) => setBlock(e.target.value)}>
            <option value="all">all</option>
            {[1, 2, 3, 4].map((b) => (
              <option key={b} value={String(b)}>
                {b}
              </option>
            ))}
          </select>
        </label>
        <label>
          <input type="checkbox" checked={onlyErrors} onChange={(e) => setOnlyErrors(e.target.checked)} /> Errors
        </label>
        <label>
          <input type="checkbox" checked={premature} onChange={(e) => setPremature(e.target.checked)} /> Premature
        </label>
        <label>
          <input type="checkbox" checked={late} onChange={(e) => setLate(e.target.checked)} /> Late
        </label>
        <label>
          <input type="checkbox" checked={repeated} onChange={(e) => setRepeated(e.target.checked)} /> Repeated
        </label>
        <label>
          <input type="checkbox" checked={focusLoss} onChange={(e) => setFocusLoss(e.target.checked)} /> Focus loss
        </label>
        <label>
          <input
            type="checkbox"
            checked={timingAnomaly}
            onChange={(e) => setTimingAnomaly(e.target.checked)}
          />{' '}
          Timing anomaly
        </label>
      </div>
      <div className="inspector-grid">
        <table>
          <thead>
            <tr>
              <th>Cond</th>
              <th>Blk</th>
              <th>#</th>
              <th>Class</th>
              <th>RT</th>
              <th>Onset err</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((t) => (
              <tr
                key={`${t.condition}-${t.trial_number}`}
                onClick={() => setSelected(t)}
                className={selected === t ? 'selected' : undefined}
              >
                <td>{t.condition[0]}</td>
                <td>{t.block_number}</td>
                <td>{t.trial_number}</td>
                <td>{t.response_classification}</td>
                <td>{t.reaction_time_ms ?? '—'}</td>
                <td>{t.onset_timing_error?.toFixed(2) ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <pre className="detail">{selected ? JSON.stringify({ trial: selected, events: selectedEvents }, null, 2) : 'Select a trial'}</pre>
      </div>
    </section>
  );
}
