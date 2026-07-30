import { BrandMark } from './brand/BrandMark';

interface Props {
  refreshRate: number | null;
  os: string;
  onReady: () => void;
  onEstimate: () => Promise<number>;
}

export function DeviceCheck({ refreshRate, os, onReady, onEstimate }: Props) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <span className="panel-kicker">Setup</span>
          <h1>Device check</h1>
          <p className="lead">
            Quick readiness checks before the attention task begins.
          </p>
        </div>
        <BrandMark variant="compact" />
      </div>

      <ul className="check-list">
        <li>
          <span className="check-list__mark" aria-hidden>
            1
          </span>
          <span>Use a desktop or laptop keyboard with a working space bar</span>
        </li>
        <li>
          <span className="check-list__mark" aria-hidden>
            2
          </span>
          <span>Find a quiet setting with minimal distractions</span>
        </li>
        <li>
          <span className="check-list__mark" aria-hidden>
            3
          </span>
          <span>Full-screen mode will be requested for the session</span>
        </li>
        <li>
          <span className="check-list__mark" aria-hidden>
            4
          </span>
          <span>No internet connection is required — this runs offline</span>
        </li>
      </ul>

      <div className="stat-row">
        <div className="stat-tile">
          <span className="stat-tile__label">Display refresh</span>
          <span className="stat-tile__value">{refreshRate ?? '…'} Hz</span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile__label">Operating system</span>
          <span className="stat-tile__value" style={{ fontSize: '1.15rem' }}>
            {os}
          </span>
        </div>
      </div>

      <div className="row">
        <button type="button" className="btn--secondary" onClick={() => void onEstimate()}>
          Re-estimate refresh rate
        </button>
        <button type="button" className="btn--large" onClick={onReady}>
          Begin session
        </button>
      </div>
    </section>
  );
}
