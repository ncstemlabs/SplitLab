import { ArrowDown, ArrowUp, Copy, Pencil, Trash2 } from 'lucide-react';
import type { PoolId, SwimBlock } from '../types';
import { POOLS } from '../lib/pools';
import {
  baseRestCs,
  BLOCK_LIMITS,
  enforceBlock,
  INTENSITIES,
  intensityInfo,
  STROKES,
  type BlockSchedule,
} from '../lib/swim';
import {
  formatSecondsValue,
  formatSmart,
  MAX_TIME_CS,
} from '../lib/time';
import {
  IconButton,
  NumberInput,
  SecondsField,
  Segmented,
  SelectField,
  StepperInput,
  TimeField,
} from './ui';

interface BlockCardProps {
  block: SwimBlock;
  index: number;
  pool: PoolId;
  schedule: BlockSchedule;
  isFirst: boolean;
  isLast: boolean;
  onUpdate: (id: string, updater: (block: SwimBlock) => SwimBlock) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  onMove: (id: string, direction: -1 | 1) => void;
}

export function BlockCard({
  block,
  index,
  pool,
  schedule,
  isFirst,
  isLast,
  onUpdate,
  onDelete,
  onDuplicate,
  onMove,
}: BlockCardProps) {
  const poolInfo = POOLS[pool];
  const setNumber = index + 1;
  const targetCs = schedule.baseTargetCs;
  const restCs = baseRestCs(block);
  const update = (patch: Partial<SwimBlock>) => {
    onUpdate(block.id, (current) => enforceBlock({ ...current, ...patch }));
  };

  const negativeOn = block.negativeSplit.enabled;
  const descendingOn = block.descending.enabled;
  const progressiveOn = block.progressive.enabled;
  const showAdvanced = negativeOn || descendingOn || progressiveOn;
  const showSplits = negativeOn;
  const canQuarterSplit = block.distance >= 100;

  let clampMessage = '';
  if (schedule.descClamped && schedule.progClamped) {
    clampMessage = `Steps were reduced to ${formatSecondsValue(schedule.effectiveDescStepCs)} s drop and ${formatSecondsValue(Math.round(schedule.effectiveProgStepCs))} s/100 so every target stays valid.`;
  } else if (schedule.descClamped) {
    clampMessage = `Drop limited to ${formatSecondsValue(schedule.effectiveDescStepCs)} s per rep so every target stays valid.`;
  } else if (schedule.progClamped) {
    clampMessage = `Pace drop limited to ${formatSecondsValue(Math.round(schedule.effectiveProgStepCs))} s per 100 per rep so every target stays valid.`;
  }

  return (
    <article className="block-card" aria-label={`Set ${setNumber}: ${block.reps} by ${block.distance} ${poolInfo.unit} ${STROKES.find((s) => s.id === block.stroke)?.label ?? ''}`}>
      <header className="block-top">
        <span className="block-index" aria-hidden="true">
          {String(setNumber).padStart(2, '0')}
        </span>

        <div className="block-volume">
          <StepperInput
            value={block.reps}
            min={BLOCK_LIMITS.repsMin}
            max={BLOCK_LIMITS.repsMax}
            onChange={(reps) => update({ reps })}
            ariaLabel={`Repetitions for set ${setNumber}`}
            decreaseLabel={`Decrease repetitions for set ${setNumber}`}
            increaseLabel={`Increase repetitions for set ${setNumber}`}
          />
          <span className="block-times" aria-hidden="true">
            ×
          </span>
          <NumberInput
            value={block.distance}
            min={poolInfo.length}
            max={BLOCK_LIMITS.distanceMax}
            step={poolInfo.length}
            integer
            multipleOfStep
            multipleError={`Use a multiple of ${poolInfo.length} ${poolInfo.unit}.`}
            onCommit={(distance) => update({ distance })}
            ariaLabel={`Distance per repetition for set ${setNumber}`}
            suffix={poolInfo.unit}
            className="distance-input"
          />
        </div>

        <div className="block-selects">
          <SelectField
            value={block.stroke}
            onChange={(stroke) => update({ stroke })}
            options={STROKES.map((stroke) => ({ value: stroke.id, label: stroke.label }))}
            ariaLabel={`Stroke for set ${setNumber}`}
            className="stroke-select"
          />
          <span className="intensity-select-wrap">
            <span
              className={`intensity-dot intensity-dot--${block.intensity}`}
              title={intensityInfo(block.intensity).description}
              aria-hidden="true"
            />
            <SelectField
              value={block.intensity}
              onChange={(intensity) => update({ intensity })}
              options={INTENSITIES.map((intensity) => ({ value: intensity.id, label: intensity.label }))}
              ariaLabel={`Intensity for set ${setNumber}`}
              className="intensity-select"
            />
          </span>
        </div>

        <div className="block-actions">
          <IconButton
            size="sm"
            label={`Move set ${setNumber} up`}
            disabled={isFirst}
            onClick={() => onMove(block.id, -1)}
          >
            <ArrowUp size={15} />
          </IconButton>
          <IconButton
            size="sm"
            label={`Move set ${setNumber} down`}
            disabled={isLast}
            onClick={() => onMove(block.id, 1)}
          >
            <ArrowDown size={15} />
          </IconButton>
          <IconButton size="sm" label={`Duplicate set ${setNumber}`} onClick={() => onDuplicate(block.id)}>
            <Copy size={15} />
          </IconButton>
          <IconButton
            size="sm"
            label={`Delete set ${setNumber}`}
            className="danger-hover"
            onClick={() => onDelete(block.id)}
          >
            <Trash2 size={15} />
          </IconButton>
        </div>
      </header>

      <div className="block-fields">
        <label className="mini-field">
          <span className="mini-field-label">Send-off</span>
          <TimeField
            valueCs={block.intervalCs}
            onCommit={(intervalCs) => update({ intervalCs })}
            minCs={targetCs}
            maxCs={MAX_TIME_CS}
            ariaLabel={`Send-off time for set ${setNumber}`}
          />
        </label>
        <label className="mini-field">
          <span className="mini-field-label">
            Target pace <em>/100 {poolInfo.unit}</em>
          </span>
          <TimeField
            valueCs={block.paceCs}
            onCommit={(paceCs) => update({ paceCs })}
            minCs={BLOCK_LIMITS.paceMinCs}
            maxCs={BLOCK_LIMITS.paceMaxCs}
            ariaLabel={`Target pace per 100 for set ${setNumber}`}
          />
        </label>
        <label className="mini-field">
          <span className="mini-field-label">Rest</span>
          <TimeField
            valueCs={restCs}
            onCommit={(rest) => update({ intervalCs: targetCs + rest })}
            minCs={0}
            maxCs={MAX_TIME_CS - targetCs}
            ariaLabel={`Rest duration for set ${setNumber}`}
          />
        </label>
        <div className="mini-field mini-field--static">
          <span className="mini-field-label">Target swim</span>
          <div className="static-field" aria-label={`Target swim time for set ${setNumber}: ${formatSmart(targetCs)}`}>
            <span className="static-value">{formatSmart(targetCs)}</span>
            <span className="static-unit">per rep</span>
          </div>
        </div>
      </div>

      <div className="block-toggles" role="group" aria-label={`Training toggles for set ${setNumber}`}>
        <button
          type="button"
          role="switch"
          aria-checked={negativeOn}
          aria-label={`Negative split for set ${setNumber}`}
          className={`toggle-chip ${negativeOn ? 'is-on' : ''}`}
          onClick={() =>
            update({ negativeSplit: { ...block.negativeSplit, enabled: !negativeOn } })
          }
        >
          <span className="toggle-chip__track" aria-hidden="true">
            <span className="toggle-chip__thumb" />
          </span>
          Negative split
        </button>
        <button
          type="button"
          role="switch"
          aria-checked={descendingOn}
          aria-label={`Descending intervals for set ${setNumber}`}
          title="Each rep's send-off and target get faster; rest stays the same."
          className={`toggle-chip ${descendingOn ? 'is-on' : ''}`}
          onClick={() =>
            update({ descending: { ...block.descending, enabled: !descendingOn } })
          }
        >
          <span className="toggle-chip__track" aria-hidden="true">
            <span className="toggle-chip__thumb" />
          </span>
          Descending
        </button>
        <button
          type="button"
          role="switch"
          aria-checked={progressiveOn}
          aria-label={`Progressive pace for set ${setNumber}`}
          title="Each rep gets faster while the send-off stays fixed."
          className={`toggle-chip ${progressiveOn ? 'is-on' : ''}`}
          onClick={() =>
            update({ progressive: { ...block.progressive, enabled: !progressiveOn } })
          }
        >
          <span className="toggle-chip__track" aria-hidden="true">
            <span className="toggle-chip__thumb" />
          </span>
          Progressive pace
        </button>
      </div>

      {showAdvanced ? (
        <div className="advanced-panel">
          <div className="advanced-options">
            {negativeOn ? (
              <div className="adv-group">
                <div className="adv-title">Negative split</div>
                <div className="adv-controls">
                  <span className="adv-control">
                    <span className="adv-label">Segments</span>
                    <Segmented
                      ariaLabel={`Negative split segments for set ${setNumber}`}
                      size="sm"
                      value={block.negativeSplit.segments === 4 ? '4' : '2'}
                      onChange={(value) =>
                        update({
                          negativeSplit: {
                            ...block.negativeSplit,
                            segments: value === '4' ? 4 : 2,
                          },
                        })
                      }
                      options={[
                        { value: '2', label: '2' },
                        {
                          value: '4',
                          label: '4',
                          disabled: !canQuarterSplit,
                          title: canQuarterSplit ? 'Four segments per rep' : 'Use at least 100 per rep for 4 segments',
                        },
                      ]}
                    />
                  </span>
                  <label className="adv-control">
                    <span className="adv-label">Build (total)</span>
                    <SecondsField
                      valueCs={block.negativeSplit.buildCs}
                      onCommit={(buildCs) =>
                        update({ negativeSplit: { ...block.negativeSplit, buildCs } })
                      }
                      minCs={0}
                      maxCs={BLOCK_LIMITS.buildMaxCs}
                      ariaLabel={`Negative split build in seconds for set ${setNumber}`}
                    />
                  </label>
                </div>
                <p className="adv-hint">
                  {schedule.buildClamped
                    ? `Build limited to ${formatSmart(schedule.effectiveBuildCs)} on the fastest rep so every segment stays positive.`
                    : 'The second half is faster than the first, and each rep keeps its exact target time.'}
                </p>
              </div>
            ) : null}

            {descendingOn ? (
              <div className="adv-group">
                <div className="adv-title">Descending intervals</div>
                <div className="adv-controls">
                  <label className="adv-control">
                    <span className="adv-label">Drop per rep</span>
                    <SecondsField
                      valueCs={block.descending.stepCs}
                      onCommit={(stepCs) =>
                        update({ descending: { ...block.descending, stepCs } })
                      }
                      minCs={10}
                      maxCs={BLOCK_LIMITS.stepMaxCs}
                      ariaLabel={`Descending drop per rep in seconds for set ${setNumber}`}
                    />
                  </label>
                </div>
                <p className="adv-hint">
                  {schedule.descClamped
                    ? `Drop limited to ${formatSecondsValue(schedule.effectiveDescStepCs)} s per rep so every target stays valid.`
                    : 'Send-off and target both drop each rep; rest between reps stays the same.'}
                </p>
              </div>
            ) : null}

            {progressiveOn ? (
              <div className="adv-group">
                <div className="adv-title">Progressive pace</div>
                <div className="adv-controls">
                  <label className="adv-control">
                    <span className="adv-label">Faster /100 per rep</span>
                    <SecondsField
                      valueCs={block.progressive.stepCs}
                      onCommit={(stepCs) =>
                        update({ progressive: { ...block.progressive, stepCs } })
                      }
                      minCs={10}
                      maxCs={BLOCK_LIMITS.stepMaxCs}
                      ariaLabel={`Progressive pace drop per 100 and per rep in seconds for set ${setNumber}`}
                    />
                  </label>
                </div>
                <p className="adv-hint">
                  {schedule.progClamped
                    ? `Pace drop limited to ${formatSecondsValue(Math.round(schedule.effectiveProgStepCs))} s per 100 per rep so every target stays valid.`
                    : 'Send-off stays fixed. Each rep gets faster, so your rest grows through the set.'}
                </p>
              </div>
            ) : null}
          </div>

          {clampMessage && (descendingOn || progressiveOn) ? (
            <p className="adv-clamp" role="status">
              {clampMessage}
            </p>
          ) : null}

          <div className="rep-schedule">
            <div className="rep-schedule-head">
              <span className="rep-schedule-title">Rep schedule</span>
              <span className="rep-schedule-meta">
                {schedule.reps.length} {schedule.reps.length === 1 ? 'rep' : 'reps'} ·{' '}
                {formatSmart(schedule.setDurationCs)} set time
              </span>
            </div>
            <div className="rep-schedule-scroll">
              <table className="rep-table" aria-label={`Rep schedule for set ${setNumber}`}>
                <thead>
                  <tr>
                    <th scope="col">#</th>
                    <th scope="col">Target</th>
                    <th scope="col">Send-off</th>
                    <th scope="col">Rest</th>
                    {showSplits ? <th scope="col">Splits</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {schedule.reps.map((rep) => (
                    <tr key={rep.rep}>
                      <td>{rep.rep}</td>
                      <td className="rep-strong">{formatSmart(rep.targetCs)}</td>
                      <td>{formatSmart(rep.sendOffCs)}</td>
                      <td>{formatSmart(rep.restCs)}</td>
                      {showSplits ? (
                        <td className="rep-splits">
                          {rep.segmentsCs.map((segment) => formatSmart(segment)).join(' + ')}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      <label className="note-row">
        <Pencil size={13} strokeWidth={2} aria-hidden="true" />
        <span className="sr-only">Note for set {setNumber}</span>
        <input
          className="note-input"
          type="text"
          value={block.notes}
          maxLength={BLOCK_LIMITS.notesMax}
          placeholder="Add a note for this set (optional)"
          aria-label={`Note for set ${setNumber}`}
          onChange={(event) => update({ notes: event.target.value })}
        />
      </label>
    </article>
  );
}
