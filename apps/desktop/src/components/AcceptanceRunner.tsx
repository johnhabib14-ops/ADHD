import { useMemo, useState } from 'react';
import { getVersionManifest } from '@dcait/core';
import * as api from '../lib/tauri-api';

export interface AcceptanceItem {
  id: string;
  label: string;
  targetCount: number;
}

const ITEMS: AcceptanceItem[] = [
  { id: 'uninterrupted', label: 'Uninterrupted full administrations', targetCount: 5 },
  { id: 'focus_loss', label: 'Deliberate focus-loss administrations', targetCount: 3 },
  { id: 'interrupt_recover', label: 'Interrupted sessions with recovery', targetCount: 2 },
  { id: 'rapid_repeat', label: 'Rapid / repeated keypress administrations', targetCount: 2 },
  { id: 'both_orders', label: 'Both condition orders observed', targetCount: 2 },
  { id: 'multi_seed', label: 'Several different random seeds', targetCount: 3 },
  { id: 'boundary_rt', label: 'Boundary RT probes (~120 / ~900 ms)', targetCount: 1 },
  { id: 'export_reconcile', label: 'Export reconciliation pass', targetCount: 1 },
];

const DEBRIEF = [
  'What was the rule in the first condition?',
  'What was the rule in the second condition?',
  'Was any symbol difficult to distinguish?',
  'Did you ever forget which condition you were completing?',
  'Did anything distract or confuse you?',
];

interface Props {
  deviceInformation: string;
  onClose: () => void;
}

export function AcceptanceRunner({ deviceInformation, onClose }: Props) {
  const versions = useMemo(() => getVersionManifest(), []);
  const [reviewer, setReviewer] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [pass, setPass] = useState<Record<string, boolean | null>>({});
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [debrief, setDebrief] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<string | null>(null);

  const save = async (itemId: string) => {
    const payload = {
      item_id: itemId,
      pass: pass[itemId] === true,
      notes: notes[itemId] ?? '',
      count: counts[itemId] ?? 0,
      reviewer,
      device_information: deviceInformation,
      versions,
      debrief,
      recorded_at: new Date().toISOString(),
    };
    await api.saveAcceptanceRun(payload);
    setStatus(`Saved ${itemId}`);
  };

  return (
    <section className="panel">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2>Manual acceptance runner</h2>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
      <p className="disclaimer">
        Software tests are not psychometric validation. Record hardware/admin results honestly.
      </p>
      <label>
        Reviewer{' '}
        <input value={reviewer} onChange={(e) => setReviewer(e.target.value)} />
      </label>
      <ul>
        {ITEMS.map((item) => (
          <li key={item.id} className="accept-item">
            <strong>
              {item.label} (target {item.targetCount})
            </strong>
            <div className="row">
              <label>
                Count{' '}
                <input
                  type="number"
                  min={0}
                  value={counts[item.id] ?? 0}
                  onChange={(e) =>
                    setCounts((c) => ({ ...c, [item.id]: Number(e.target.value) }))
                  }
                />
              </label>
              <label>
                <input
                  type="radio"
                  name={`pass-${item.id}`}
                  checked={pass[item.id] === true}
                  onChange={() => setPass((p) => ({ ...p, [item.id]: true }))}
                />{' '}
                Pass
              </label>
              <label>
                <input
                  type="radio"
                  name={`pass-${item.id}`}
                  checked={pass[item.id] === false}
                  onChange={() => setPass((p) => ({ ...p, [item.id]: false }))}
                />{' '}
                Fail
              </label>
              <button type="button" onClick={() => void save(item.id)}>
                Save
              </button>
            </div>
            <textarea
              placeholder="Notes"
              value={notes[item.id] ?? ''}
              onChange={(e) => setNotes((n) => ({ ...n, [item.id]: e.target.value }))}
            />
          </li>
        ))}
      </ul>
      <h3>Usability debrief prompts</h3>
      {DEBRIEF.map((q) => (
        <label key={q} className="debrief">
          {q}
          <textarea value={debrief[q] ?? ''} onChange={(e) => setDebrief((d) => ({ ...d, [q]: e.target.value }))} />
        </label>
      ))}
      {status && <p className="banner">{status}</p>}
    </section>
  );
}
