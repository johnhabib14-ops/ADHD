import { BREAK_DURATION_MS } from '@dcait/core';
import { useEffect, useState } from 'react';
import { BrandMark } from './brand/BrandMark';

interface Props {
  onDone: () => void;
}

const CIRCUMFERENCE = 2 * Math.PI * 45;

export function BreakScreen({ onDone }: Props) {
  const totalSec = Math.ceil(BREAK_DURATION_MS / 1000);
  const [remaining, setRemaining] = useState(totalSec);

  useEffect(() => {
    const start = performance.now();
    const id = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((BREAK_DURATION_MS - (performance.now() - start)) / 1000));
      setRemaining(left);
      if (left <= 0) {
        window.clearInterval(id);
        onDone();
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [onDone]);

  const progress = remaining / totalSec;
  const dashOffset = CIRCUMFERENCE * (1 - progress);

  return (
    <section className="panel break-panel">
      <BrandMark variant="compact" />
      <span className="panel-kicker" style={{ marginTop: '1.5rem' }}>
        Mid-session pause
      </span>
      <h1>Short break</h1>
      <p className="lead" style={{ marginInline: 'auto' }}>
        Rest your eyes. The next condition begins automatically.
      </p>

      <div className="break-timer" aria-live="polite" aria-atomic="true">
        <svg viewBox="0 0 100 100" aria-hidden>
          <circle className="break-timer__track" cx="50" cy="50" r="45" />
          <circle
            className="break-timer__progress"
            cx="50"
            cy="50"
            r="45"
            style={{ strokeDashoffset: dashOffset, strokeDasharray: CIRCUMFERENCE }}
          />
        </svg>
        <div>
          <span className="break-timer__value">{remaining}</span>
          <span className="break-timer__unit">seconds</span>
        </div>
      </div>

      <button type="button" className="btn--secondary" onClick={onDone}>
        Continue now
      </button>
    </section>
  );
}
