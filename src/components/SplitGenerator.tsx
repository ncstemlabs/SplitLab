import {
  AlertCircle,
  AlignJustify,
  CheckCircle2,
  FileSpreadsheet,
  Lock,
  RotateCcw,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import type { PoolId, SplitInterval, SplitStrategy } from '../types';
import { distancePresets, POOLS, splitIntervalsFor } from '../lib/pools';
import { downloadSplitsCsv } from '../lib/export';
import {
  customRowBoundsCs,
  isSplitInterval,
  splitBaseKey,
  strategyLabel,
  type SplitResult,
  type SplitSuccess,
} from '../lib/splits';
import { formatNumber, normalizeWorkoutName } from '../lib/swim';
import { formatSecondsValue, formatSplitTime, MAX_TIME_CS } from '../lib/time';
import { PoolSelector } from './PoolSelector';
import {
  Button,
  NumberInput,
  SecondsField,
  Segmented,
  TimeField,
  type ToastTone,
} from './ui';

export interface SplitCustomState {
  key: string;
  timesCs: number[];
}

interface SplitGeneratorProps {
  pool: PoolId;
  onPoolChange: (pool: PoolId) => void;
  distance: number;
  onDistanceChange: (distance: number) => void;
  targetCs: number;
  onTargetChange: (cs: number) => void;
  splitInterval: SplitInterval;
  onIntervalChange: (interval: SplitInterval) => void;
  strategy: SplitStrategy;
  onStrategyChange: (strategy: SplitStrategy) => void;
  stepCs: number;
  onStepChange: (cs: number) => void;
  custom: SplitCustomState | null;
  onCustomChange: (custom: SplitCustomState | null) => void;
  schedule: SplitResult;
  workoutName: string;
  notify: (message: string, tone?: ToastTone) => void;
}

const STRATEGIES: Array<{
  id: SplitStrategy;
  label: string;
  short: string;
  description: string;
  icon: LucideIcon;
}> = [
  {
    id: 'even',
    label: 'Even Splits',
    short: 'Even',
    description: 'Same pace every split.',
    icon: AlignJustify,
  },
  {
    id: 'negative',
    label: 'Negative Splits',
    short: 'Negative',
    description: 'Start controlled, finish faster.',
    icon: TrendingUp,
  },
  {
    id: 'positive',
    label: 'Positive Splits',
    short: 'Positive',
    description: 'Go out strong, ease the finish.',
    icon: TrendingDown,
  },
  {
    id: 'custom',
    label: 'Custom Pace Progression',
    short: 'Custom',
    description: 'Set each split time by hand.',
    icon: SlidersHorizontal,
  },
];

export function SplitGenerator({
  pool,
  onPoolChange,
  distance,
  onDistanceChange,
  targetCs,
  onTargetChange,
  splitInterval,
  onIntervalChange,
  strategy,
  onStrategyChange,
  stepCs,
  onStepChange,
  custom,
  onCustomChange,
  schedule,
  workoutName,
  notify,
}: SplitGeneratorProps) {
  const info = POOLS[pool];
  const presets = distancePresets(pool);
  const intervals = splitIntervalsFor(pool);
  const stepDirection = strategy === 'negative' ? 'Faster' : 'Slower';

  const handleExportCsv = (plan: SplitSuccess) => {
    const filename = downloadSplitsCsv({
      name: normalizeWorkoutName(workoutName),
      schedule: plan,
    });
    notify(`Split table exported as ${filename}.`, 'success');
  };

  const handleCustomEdit = (plan: SplitSuccess, rowIndex: number, cs: number) => {
    const timesCs = plan.rows.map((row) => row.timeCs);
    timesCs[rowIndex] = cs;
    onCustomChange({ key: plan.key, timesCs });
  };

  const customApplies = schedule.ok && schedule.strategy === 'custom';
  const firstPace = schedule.ok ? schedule.rows[0].pace100Cs : 0;
  const lastPace = schedule.ok ? schedule.rows[schedule.rows.length - 1].pace100Cs : 0;
  const activeKey = splitBaseKey(pool, distance, targetCs, splitInterval);
  const customMatches = custom !== null && custom.key === activeKey;

  return (
    <div className="page tool-page">
      <div className="page-head">
        <div className="page-head-main">
          <div className="eyebrow">Split Generator</div>
          <h1 className="page-title">Shape the race, split by split.</h1>
          <p className="page-sub">
            Choose a distance, finish time and strategy. Every plan adds up to your target,
            exactly.
          </p>
        </div>
      </div>

      <div className="tool-layout">
        <section className="tool-card split-form" aria-label="Split plan settings">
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
              <label className="form-label" htmlFor="split-distance">
                Total distance
              </label>
              <NumberInput
                id="split-distance"
                value={distance}
                onCommit={onDistanceChange}
                min={info.length}
                max={20000}
                step={info.length}
                integer
                multipleOfStep
                multipleError={`Use a multiple of ${info.length} ${info.unit}.`}
                ariaLabel={`Total distance in ${info.unitName}`}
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
              <label className="form-label" htmlFor="split-target">
                Target finish time
              </label>
              <TimeField
                id="split-target"
                valueCs={targetCs}
                onCommit={onTargetChange}
                minCs={1}
                maxCs={MAX_TIME_CS}
                ariaLabel="Target finish time"
                className="time-field--lg"
              />
              <p className="field-caption">
                Use m:ss, m:ss.t or h:mm:ss. The final cumulative time always equals this target.
              </p>
            </div>

            <div className="field-block">
              <span className="form-label">Split interval</span>
              <Segmented
                ariaLabel="Split interval"
                value={String(splitInterval)}
                onChange={(value) => {
                  const next = Number(value);
                  if (isSplitInterval(next)) onIntervalChange(next);
                }}
                options={intervals.map((value) => ({
                  value: String(value),
                  label: `${value} ${info.unit}`,
                  ariaLabel: `Split every ${value} ${info.unit}`,
                }))}
                fullWidth
              />
              <p className="field-caption">
                Splits fill the distance in order. If the distance is not a multiple of the
                interval, the last split takes the remainder.
              </p>
            </div>

            <div className="field-block">
              <span className="form-label" id="split-strategy-label">
                Split strategy
              </span>
              <div
                className="strategy-grid"
                role="radiogroup"
                aria-labelledby="split-strategy-label"
              >
                {STRATEGIES.map((item) => {
                  const Icon = item.icon;
                  const active = strategy === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={`${item.label} — ${item.description}`}
                      className={`strategy-option ${active ? 'is-active' : ''}`}
                      onClick={() => onStrategyChange(item.id)}
                    >
                      <span className="strategy-icon" aria-hidden="true">
                        <Icon size={16} strokeWidth={2.1} />
                      </span>
                      <span className="strategy-text">
                        <strong>{item.label}</strong>
                        <span>{item.description}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {strategy === 'negative' || strategy === 'positive' ? (
              <div className="field-block">
                <label className="form-label" htmlFor="split-step">
                  {stepDirection} each split by
                </label>
                <SecondsField
                  id="split-step"
                  valueCs={stepCs}
                  onCommit={onStepChange}
                  minCs={0}
                  maxCs={6000}
                  ariaLabel={`Pace change per split in seconds, ${stepDirection.toLowerCase()}`}
                />
                <p className="field-caption">
                  Target pace changes by this many seconds per 100 for each split.{' '}
                  {strategy === 'negative'
                    ? 'Later splits get faster.'
                    : 'Later splits get slower.'}{' '}
                  The change is capped if needed so every split stays valid.
                </p>
              </div>
            ) : null}

            {strategy === 'custom' ? (
              <p className="inline-note">
                <SlidersHorizontal size={15} strokeWidth={2} aria-hidden="true" />
                Edit split times directly in the table. The final split balances automatically to
                match your target.
              </p>
            ) : null}
          </div>
        </section>

        <div className="split-results" aria-live="polite">
          {!schedule.ok ? (
            <section className="plan-error" role="alert">
              <span className="plan-error-icon" aria-hidden="true">
                <AlertCircle size={20} />
              </span>
              <div>
                <h2>This split plan needs a quick fix</h2>
                <p>{schedule.error}</p>
                <p className="plan-error-hint">
                  Adjust the distance, target time or split interval. The table will rebuild as
                  soon as the inputs are valid.
                </p>
              </div>
            </section>
          ) : (
            <>
              <section className="split-hero" aria-label="Split plan summary">
                <div className="split-hero-main">
                  <span className="overline">Target finish · {strategyLabel(schedule.strategy)}</span>
                  <div className="split-hero-value">{formatSplitTime(schedule.targetCs)}</div>
                  <p className="split-hero-meta">
                    {formatNumber(schedule.totalDistance)} {info.unit} · {info.id}{' '}
                    {info.name.toLowerCase()} ({info.lengthLabel}) · {schedule.segments}{' '}
                    {schedule.segments === 1 ? 'split' : 'splits'}
                  </p>
                </div>
                <div className="split-hero-side">
                  <div>
                    <span>Average /100 {info.unit}</span>
                    <strong>{formatSplitTime(schedule.avgPace100Cs)}</strong>
                  </div>
                  <div>
                    <span>{schedule.segments === 1 ? 'Split pace' : 'First → last pace /100'}</span>
                    <strong>
                      {formatSplitTime(firstPace)}
                      {schedule.segments > 1 ? (
                        <>
                          {' '}
                          <i aria-hidden="true">→</i> {formatSplitTime(lastPace)}
                        </>
                      ) : null}
                    </strong>
                  </div>
                </div>
              </section>

              {schedule.stepClamped ? (
                <p className="inline-note inline-note--warn" role="status">
                  <AlertCircle size={15} strokeWidth={2} aria-hidden="true" />
                  Pace change limited to {formatSecondsValue(schedule.effectiveStepCs)} s per
                  split so every split stays within a valid pace.
                </p>
              ) : null}

              <section className="split-table-card" aria-label="Split table">
                <header className="split-table-head">
                  <div>
                    <h2>Split plan</h2>
                    <p>
                      {strategyLabel(schedule.strategy)}
                      {schedule.usingCustom ? ' · custom edits active' : ''}
                    </p>
                  </div>
                  <div className="split-table-actions">
                    {strategy === 'custom' && customMatches && schedule.segments > 1 ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={RotateCcw}
                        onClick={() => onCustomChange(null)}
                      >
                        Reset to even
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={FileSpreadsheet}
                      onClick={() => handleExportCsv(schedule)}
                    >
                      Export CSV
                    </Button>
                  </div>
                </header>

                <div className="table-scroll">
                  <table
                    className={`split-table ${customApplies && schedule.segments > 1 ? 'split-table--editable' : ''}`}
                  >
                    <caption className="sr-only">
                      Split plan for {formatNumber(schedule.totalDistance)} {info.unit}: split
                      number, split distance, split time, cumulative distance, cumulative time and
                      target pace per 100.
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col" className="col-num">
                          #
                        </th>
                        <th scope="col">Split distance</th>
                        <th scope="col">Split time</th>
                        <th scope="col">Cumulative distance</th>
                        <th scope="col">Cumulative time</th>
                        <th scope="col">Target pace /100</th>
                      </tr>
                    </thead>
                    <tbody>
                      {schedule.rows.map((row, rowIndex) => {
                        const isLast = rowIndex === schedule.rows.length - 1;
                        const editableRow =
                          strategy === 'custom' && !isLast && schedule.segments > 1;
                        const bounds = customRowBoundsCs(schedule.targetCs, schedule.rows, rowIndex);
                        return (
                          <tr key={row.index} className={isLast ? 'is-final' : ''}>
                            <td className="col-num">{row.index}</td>
                            <td>
                              {formatNumber(row.distance)} <span className="cell-unit">{info.unit}</span>
                            </td>
                            <td className="col-time">
                              {editableRow ? (
                                <TimeField
                                  compact
                                  valueCs={row.timeCs}
                                  onCommit={(cs) => handleCustomEdit(schedule, rowIndex, cs)}
                                  minCs={bounds.minCs}
                                  maxCs={bounds.maxCs}
                                  ariaLabel={`Split ${row.index} time`}
                                />
                              ) : (
                                <span className="split-time-value">
                                  {formatSplitTime(row.timeCs)}
                                  {isLast && strategy === 'custom' && schedule.segments > 1 ? (
                                    <span
                                      className="split-lock"
                                      title="Auto-balanced to keep the total exact"
                                    >
                                      <Lock size={12} strokeWidth={2.2} aria-hidden="true" />
                                      <span className="sr-only">Auto-balanced final split</span>
                                    </span>
                                  ) : null}
                                </span>
                              )}
                            </td>
                            <td>
                              {formatNumber(row.cumulativeDistance)}{' '}
                              <span className="cell-unit">{info.unit}</span>
                            </td>
                            <td className="col-time">{formatSplitTime(row.cumulativeCs)}</td>
                            <td className="col-time">{formatSplitTime(row.pace100Cs)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <footer className="split-table-foot">
                  {strategy === 'custom' && schedule.segments > 1 ? (
                    <p>
                      <Lock size={14} strokeWidth={2.1} aria-hidden="true" />
                      Edit any split except the last. The final split auto-balances so cumulative
                      time ends at exactly {formatSplitTime(schedule.targetCs)}.
                    </p>
                  ) : strategy === 'custom' ? (
                    <p>
                      <CheckCircle2 size={14} strokeWidth={2.1} aria-hidden="true" />
                      With one split, the only way to hit the target is to swim it in{' '}
                      {formatSplitTime(schedule.targetCs)}. Choose a shorter interval to edit
                      individual splits.
                    </p>
                  ) : (
                    <p>
                      <CheckCircle2 size={14} strokeWidth={2.1} aria-hidden="true" />
                      Final cumulative time is {formatSplitTime(schedule.targetCs)} — exactly your
                      target finish time.
                    </p>
                  )}
                </footer>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
