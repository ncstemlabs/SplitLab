import type { PoolId, SendOffFormat } from '../types';
import { POOLS } from '../lib/pools';
import { formatNumber } from '../lib/swim';
import { formatTimeCs, MAX_TIME_CS } from '../lib/time';
import { PoolSelector } from './PoolSelector';
import { Button, Dialog, NumberInput, Segmented, StepperInput, TimeField } from './ui';

interface SendOffDialogProps {
  open: boolean;
  onClose: () => void;
  pool: PoolId;
  onPoolChange: (pool: PoolId) => void;
  distance: number;
  onDistanceChange: (distance: number) => void;
  swimCs: number;
  onSwimChange: (cs: number) => void;
  restCs: number;
  onRestChange: (cs: number) => void;
  reps: number;
  onRepsChange: (reps: number) => void;
  format: SendOffFormat;
  onFormatChange: (format: SendOffFormat) => void;
}

interface SetTimelineProps {
  reps: number;
  swimCs: number;
  restCs: number;
  sendOffCs: number;
}

function SetTimeline({ reps, swimCs, restCs, sendOffCs }: SetTimelineProps) {
  const width = 600;
  const height = 26;
  const gap = reps > 24 ? 0.8 : 2;
  const cellWidth = (width - gap * Math.max(0, reps - 1)) / Math.max(1, reps);
  const swimFraction = sendOffCs > 0 ? swimCs / sendOffCs : 1;
  const swimWidth = cellWidth * swimFraction;
  const restWidth = cellWidth - swimWidth;
  const radius = Math.min(3, cellWidth / 4);

  return (
    <svg
      className="set-timeline"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={`Set timeline: ${reps} repetitions, each with ${formatTimeCs(swimCs, { precision: 'auto', minutes: 'trim' })} swimming and ${formatTimeCs(restCs, { precision: 'auto', minutes: 'trim' })} rest.`}
    >
      {Array.from({ length: reps }, (_, index) => {
        const x = index * (cellWidth + gap);
        return (
          <g key={index}>
            <rect
              x={x}
              y={4}
              width={Math.max(0.4, swimWidth)}
              height={18}
              rx={radius}
              className="timeline-swim"
            />
            {restCs > 0 ? (
              <rect
                x={x + swimWidth}
                y={4}
                width={Math.max(0.4, restWidth)}
                height={18}
                rx={radius}
                className="timeline-rest"
              />
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

export function SendOffDialog({
  open,
  onClose,
  pool,
  onPoolChange,
  distance,
  onDistanceChange,
  swimCs,
  onSwimChange,
  restCs,
  onRestChange,
  reps,
  onRepsChange,
  format,
  onFormatChange,
}: SendOffDialogProps) {
  const info = POOLS[pool];
  const sendOffCs = swimCs + restCs;
  const totalCs = sendOffCs * reps;
  const minutesMode = format === 'mm:ss' ? 'pad' : 'trim';
  const fmt = (cs: number) => formatTimeCs(cs, { precision: 'auto', minutes: minutesMode });

  const swimPercent = sendOffCs > 0 ? Math.min(100, Math.max(0, (swimCs / sendOffCs) * 100)) : 100;
  const restPercent = Math.max(0, 100 - swimPercent);

  const handleSwimCommit = (cs: number) => {
    onSwimChange(cs);
    if (cs + restCs > MAX_TIME_CS) onRestChange(Math.max(0, MAX_TIME_CS - cs));
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      eyebrow="Training tool"
      title="Send-off & Rest"
      description="Send-off = target swim time + rest. Set both, and SplitLab gives you the interval and the total time for the set."
      size="xl"
      className="sendoff-dialog"
      footer={
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="sendoff-layout">
        <div className="sendoff-inputs">
          <div className="field-block">
            <span className="form-label">Pool format</span>
            <PoolSelector pool={pool} onChange={onPoolChange} fullWidth />
            <p className="field-caption">
              {info.name} · {info.lengthLabel} lengths · distances in {info.unitName}
            </p>
          </div>

          <div className="sendoff-grid">
            <div className="field-block">
              <label className="form-label" htmlFor="sendoff-distance">
                Swim distance
              </label>
              <NumberInput
                id="sendoff-distance"
                value={distance}
                onCommit={onDistanceChange}
                min={info.length}
                max={20000}
                step={info.length}
                integer
                multipleOfStep
                multipleError={`Use a multiple of ${info.length} ${info.unit}.`}
                ariaLabel={`Swim distance in ${info.unitName}`}
                suffix={info.unit}
                className="input-shell--lg"
              />
            </div>

            <div className="field-block">
              <span className="form-label">Repetitions</span>
              <StepperInput
                value={reps}
                min={1}
                max={100}
                onChange={onRepsChange}
                ariaLabel="Number of repetitions"
                decreaseLabel="Decrease repetitions"
                increaseLabel="Increase repetitions"
                className="stepper--lg"
              />
            </div>

            <div className="field-block">
              <label className="form-label" htmlFor="sendoff-swim">
                Target swim time
              </label>
              <TimeField
                id="sendoff-swim"
                valueCs={swimCs}
                onCommit={handleSwimCommit}
                minCs={1}
                maxCs={MAX_TIME_CS}
                ariaLabel="Target swim time"
                className="time-field--lg"
              />
            </div>

            <div className="field-block">
              <label className="form-label" htmlFor="sendoff-rest">
                Rest duration
              </label>
              <TimeField
                id="sendoff-rest"
                valueCs={restCs}
                onCommit={onRestChange}
                minCs={0}
                maxCs={MAX_TIME_CS - swimCs}
                ariaLabel="Rest duration"
                className="time-field--lg"
              />
            </div>
          </div>

          <p className="field-caption sendoff-caption">
            Rest counts from the moment you finish the swim. The send-off is the full cycle: target
            swim plus rest.
          </p>
        </div>

        <section className="sendoff-result" aria-label="Send-off result" aria-live="polite">
          <div className="sendoff-result-top">
            <span className="overline">Send-off</span>
            <Segmented
              ariaLabel="Send-off time format"
              size="sm"
              value={format}
              onChange={onFormatChange}
              options={[
                { value: 'mm:ss', label: 'MM:SS', title: 'Pad minutes with a leading zero — 01:40' },
                { value: 'm:ss', label: 'M:SS', title: 'Minutes without a leading zero — 1:40' },
              ]}
            />
          </div>

          <div className="sendoff-big" data-testid="sendoff-value">
            {fmt(sendOffCs)}
          </div>
          <p className="sendoff-formula">
            {fmt(swimCs)} swim <span aria-hidden="true">+</span> {fmt(restCs)} rest
            <span className="sendoff-formula-tail"> · every rep</span>
          </p>

          <div className="sendoff-stats">
            <div>
              <span>Target swim</span>
              <strong>{fmt(swimCs)}</strong>
            </div>
            <div>
              <span>Rest</span>
              <strong>{fmt(restCs)}</strong>
            </div>
            <div>
              <span>Repetitions</span>
              <strong>{reps}</strong>
            </div>
            <div>
              <span>Total set time</span>
              <strong>{fmt(totalCs)}</strong>
            </div>
          </div>

          <div className="sendoff-visual">
            <div className="viz-head">
              <span>One cycle</span>
              <span>{fmt(sendOffCs)}</span>
            </div>
            <div
              className="cycle-bar"
              role="img"
              aria-label={`One cycle: ${fmt(swimCs)} swimming, then ${fmt(restCs)} rest.`}
            >
              <span className="cycle-swim" style={{ width: `${swimPercent}%` }} />
              {restCs > 0 ? <span className="cycle-rest" style={{ width: `${restPercent}%` }} /> : null}
            </div>
            <div className="cycle-legend">
              <span>
                <i className="legend-swatch legend-swatch--swim" aria-hidden="true" />
                Swim · {fmt(swimCs)} {sendOffCs > 0 ? `(${Math.round(swimPercent)}%)` : ''}
              </span>
              <span>
                <i className="legend-swatch legend-swatch--rest" aria-hidden="true" />
                Rest · {fmt(restCs)} {sendOffCs > 0 ? `(${Math.round(restPercent)}%)` : ''}
              </span>
            </div>

            <div className="viz-head viz-head--set">
              <span>Full set</span>
              <span>
                {reps} × {formatNumber(distance)} {info.unit} · {fmt(totalCs)}
              </span>
            </div>
            <SetTimeline reps={reps} swimCs={swimCs} restCs={restCs} sendOffCs={sendOffCs} />
            <div className="timeline-ends">
              <span>Rep 1</span>
              <span>Rep {reps}</span>
            </div>
          </div>
        </section>
      </div>
    </Dialog>
  );
}
