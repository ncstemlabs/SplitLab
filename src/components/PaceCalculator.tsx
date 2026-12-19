import { Flag, Gauge, Repeat, Timer } from 'lucide-react';
import type { PoolId, StrokeId } from '../types';
import { distancePresets, POOLS } from '../lib/pools';
import { formatNumber, STROKES, strokeInfo } from '../lib/swim';
import { formatTimeCs, MAX_TIME_CS } from '../lib/time';
import { NumberInput, SelectField, TimeField } from './ui';
import { PoolSelector } from './PoolSelector';

interface PaceCalculatorProps {
  pool: PoolId;
  onPoolChange: (pool: PoolId) => void;
  distance: number;
  onDistanceChange: (distance: number) => void;
  timeCs: number;
  onTimeChange: (timeCs: number) => void;
  stroke: StrokeId;
  onStrokeChange: (stroke: StrokeId) => void;
}

function paceTenths(cs: number): string {
  return formatTimeCs(cs, { precision: 1, minutes: 'trim' });
}

export function PaceCalculator({
  pool,
  onPoolChange,
  distance,
  onDistanceChange,
  timeCs,
  onTimeChange,
  stroke,
  onStrokeChange,
}: PaceCalculatorProps) {
  const info = POOLS[pool];
  const strokeData = strokeInfo(stroke);
  const presets = distancePresets(pool);

  const pace100 = (timeCs * 100) / distance;
  const pace50 = (timeCs * 50) / distance;
  const pace25 = (timeCs * 25) / distance;

  const equivalents = presets.map((presetDistance) => ({
    distance: presetDistance,
    timeCs: Math.round((timeCs * presetDistance) / distance),
  }));

  return (
    <div className="page tool-page">
      <div className="page-head">
        <div className="page-head-main">
          <div className="eyebrow">Pace Calculator</div>
          <h1 className="page-title">Every distance, one pace.</h1>
          <p className="page-sub">
            Enter a swim to get your average pace per 100, per 50 and per 25, plus equivalent
            times for common distances.
          </p>
        </div>
      </div>

      <div className="tool-layout">
        <section className="tool-card pace-form" aria-label="Pace inputs">
          <div className="tool-card-section">
            <div className="field-block">
              <span className="form-label">Pool format</span>
              <PoolSelector pool={pool} onChange={onPoolChange} fullWidth />
              <p className="field-caption">
                {info.name} · {info.lengthLabel} lengths · distances in {info.unitName}
              </p>
            </div>
          </div>

          <div className="tool-card-section">
            <div className="field-block">
              <label className="form-label" htmlFor="pace-distance">
                Distance
              </label>
              <NumberInput
                id="pace-distance"
                value={distance}
                onCommit={onDistanceChange}
                min={info.length}
                max={20000}
                step={info.length}
                integer
                multipleOfStep
                multipleError={`Use a multiple of ${info.length} ${info.unit}.`}
                ariaLabel={`Distance in ${info.unitName}`}
                suffix={info.unit}
                className="input-shell--lg"
              />
              <div className="chip-row" role="group" aria-label="Distance presets">
                {presets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={`chip ${distance === preset ? 'is-active' : ''}`}
                    aria-pressed={distance === preset}
                    aria-label={`Set distance to ${preset} ${info.unit}`}
                    onClick={() => onDistanceChange(preset)}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-block">
              <label className="form-label" htmlFor="pace-time">
                Swim time
              </label>
              <TimeField
                id="pace-time"
                valueCs={timeCs}
                onCommit={onTimeChange}
                minCs={1}
                maxCs={MAX_TIME_CS}
                ariaLabel="Swim time"
                className="time-field--lg"
              />
              <p className="field-caption">Use m:ss, m:ss.t or h:mm:ss. Zero and negative times are not accepted.</p>
            </div>

            <div className="field-block">
              <label className="form-label" htmlFor="pace-stroke">
                Stroke
              </label>
              <SelectField
                id="pace-stroke"
                value={stroke}
                onChange={onStrokeChange}
                options={STROKES.map((item) => ({ value: item.id, label: item.label }))}
                ariaLabel="Stroke"
                className="select--full"
              />
            </div>

            <p className="live-note">
              <span className="live-dot" aria-hidden="true" />
              Results update as you type.
            </p>
          </div>
        </section>

        <div className="pace-results" aria-live="polite">
          <section className="pace-hero" aria-label="Average pace per 100">
            <div className="pace-hero-copy">
              <span className="overline">Average pace</span>
              <div className="pace-hero-value">
                {paceTenths(pace100)}
                <span className="pace-hero-unit">
                  /100 {info.unit}
                </span>
              </div>
              <p className="pace-hero-meta">
                {strokeData.label} · {info.id} {info.name} · {formatNumber(distance)} {info.unit} in{' '}
                {formatTimeCs(timeCs, { precision: 'auto', minutes: 'trim' })}
              </p>
            </div>
            <span className="pace-hero-icon" aria-hidden="true">
              <Gauge size={26} strokeWidth={1.8} />
            </span>
          </section>

          <div className="pace-mini-grid">
            <section className="pace-mini-card" aria-label="Pace per 50">
              <span className="pace-mini-icon" aria-hidden="true">
                <Flag size={17} strokeWidth={2} />
              </span>
              <div>
                <span className="overline">Per 50 {info.unit}</span>
                <strong className="pace-mini-value">{paceTenths(pace50)}</strong>
                <span className="pace-mini-sub">Same effort, one length-pair at a time.</span>
              </div>
            </section>
            <section className="pace-mini-card" aria-label="Pace per 25">
              <span className="pace-mini-icon" aria-hidden="true">
                <Repeat size={17} strokeWidth={2} />
              </span>
              <div>
                <span className="overline">Per 25 {info.unit}</span>
                <strong className="pace-mini-value">{paceTenths(pace25)}</strong>
                <span className="pace-mini-sub">
                  {pool === 'LCM' ? 'Derived evenly across the 50 m length.' : 'One length at this pace.'}
                </span>
              </div>
            </section>
          </div>

          <section className="equiv-card" aria-label="Equivalent times for common distances">
            <header className="equiv-head">
              <div>
                <h2>Equivalent times</h2>
                <p>Hold this exact pace for other common distances.</p>
              </div>
              <span className="equiv-pace">
                <Timer size={14} strokeWidth={2} aria-hidden="true" />
                {paceTenths(pace100)} /100 {info.unit}
              </span>
            </header>
            <ul className="equiv-list">
              {equivalents.map((item) => {
                const active = item.distance === distance;
                return (
                  <li key={item.distance} className={active ? 'is-current' : ''}>
                    <button
                      type="button"
                      className="equiv-row"
                      aria-label={`${formatNumber(item.distance)} ${info.unit}: ${formatTimeCs(item.timeCs, { precision: 'auto', minutes: 'trim' })}. Set calculator distance to ${item.distance}.`}
                      onClick={() => onDistanceChange(item.distance)}
                    >
                      <span className="equiv-distance">
                        {formatNumber(item.distance)} <em>{info.unit}</em>
                        {active ? <span className="equiv-current-tag">Your swim</span> : null}
                      </span>
                      <span className="equiv-time">
                        {formatTimeCs(item.timeCs, { precision: 'auto', minutes: 'trim' })}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="equiv-footnote">
              Equivalent times use the unrounded pace, so there is no drift from rounding per 100.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
