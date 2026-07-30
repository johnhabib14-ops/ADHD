import { StimulusView } from './StimulusView';
import { BrandMark } from './brand/BrandMark';
import { getStimulusById, type Condition } from '@dcait/core';

interface Props {
  condition: Condition;
  criticalStimulusId: string;
  onContinue: () => void;
}

export function Instructions({ condition, criticalStimulusId, onContinue }: Props) {
  const critical = getStimulusById(criticalStimulusId);
  const isVigilance = condition === 'vigilance';

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <span className="panel-kicker">
            {isVigilance ? 'Condition A · Vigilance' : 'Condition B · Inhibition'}
          </span>
          <h1>{isVigilance ? 'Watch for the target' : 'Hold back on the target'}</h1>
          <p className="lead">
            {isVigilance
              ? 'Symbols appear one at a time. Press the space bar only when you see the diamond containing a dot. Do not respond to any other symbol. Respond as quickly and accurately as possible.'
              : 'Symbols appear one at a time. Press the space bar for every symbol except the diamond containing a dot. When that diamond appears, do not press anything. Respond as quickly and accurately as possible.'}
          </p>
        </div>
        <BrandMark variant="compact" />
      </div>

      <div className="examples">
        <div className={`example-tile ${isVigilance ? 'example-tile--go' : 'example-tile--nogo'}`}>
          <div className="stimulus-frame">
            <StimulusView
              shape={critical.shape}
              feature={critical.internalFeature}
              visible
              size={100}
            />
          </div>
          <p className="example-tile__label">
            {isVigilance ? 'Respond to this' : 'Do not respond to this'}
          </p>
        </div>
        <div className={`example-tile ${isVigilance ? 'example-tile--nogo' : 'example-tile--go'}`}>
          <div className="stimulus-frame">
            <StimulusView shape="circle" feature="vertical_line" visible size={100} />
          </div>
          <p className="example-tile__label">
            {isVigilance ? 'Do not respond' : 'Respond to this'}
          </p>
        </div>
      </div>

      <div className="row">
        <button type="button" className="btn--large" onClick={onContinue}>
          Continue to practice
        </button>
      </div>
    </section>
  );
}
