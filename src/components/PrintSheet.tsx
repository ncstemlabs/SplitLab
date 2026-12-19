import type { WorkoutExportData } from '../lib/export';
import { POOLS } from '../lib/pools';
import { strategyLabel, type SplitResult, type SplitSuccess } from '../lib/splits';
import {
  baseRestCs,
  formatNumber,
  formatRepScheduleLine,
  intensityInfo,
  normalizeWorkoutName,
  SECTIONS,
  strokeInfo,
  type BlockSchedule,
} from '../lib/swim';
import { formatSmart, formatSplitTime, formatTimeCs } from '../lib/time';

interface PrintSheetProps {
  workout: WorkoutExportData;
  split: SplitResult;
}

function padded(cs: number): string {
  return formatTimeCs(cs, { precision: 'auto', minutes: 'pad' });
}

function printRepDetails(schedule: BlockSchedule, maxReps = 40): string {
  if (schedule.reps.length <= maxReps) return formatRepScheduleLine(schedule);
  const clipped: BlockSchedule = { ...schedule, reps: schedule.reps.slice(0, maxReps) };
  return `${formatRepScheduleLine(clipped)} · … +${schedule.reps.length - maxReps} more reps (see the Split Generator or CSV for every target)`;
}

function generatedDate(): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date());
  } catch {
    return '';
  }
}

function SplitPrintTable({ plan }: { plan: SplitSuccess }) {
  const info = POOLS[plan.pool];
  return (
    <table className="print-table print-split-table">
      <thead>
        <tr>
          <th scope="col" className="print-num">
            #
          </th>
          <th scope="col" className="print-num">
            Split distance
          </th>
          <th scope="col" className="print-num">
            Split time
          </th>
          <th scope="col" className="print-num">
            Cumulative distance
          </th>
          <th scope="col" className="print-num">
            Cumulative time
          </th>
          <th scope="col" className="print-num">
            Target pace /100
          </th>
        </tr>
      </thead>
      <tbody>
        {plan.rows.map((row, index) => {
          const isLast = index === plan.rows.length - 1;
          return (
            <tr key={row.index} className={isLast ? 'print-final-row' : ''}>
              <td className="print-num">{row.index}</td>
              <td className="print-num">
                {formatNumber(row.distance)} {info.unit}
              </td>
              <td className="print-num">{formatSplitTime(row.timeCs)}</td>
              <td className="print-num">
                {formatNumber(row.cumulativeDistance)} {info.unit}
              </td>
              <td className="print-num">{formatSplitTime(row.cumulativeCs)}</td>
              <td className="print-num">{formatSplitTime(row.pace100Cs)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function PrintSheet({ workout, split }: PrintSheetProps) {
  const info = POOLS[workout.pool];
  const name = normalizeWorkoutName(workout.name);
  const { summary } = workout;
  const date = generatedDate();

  const splitPlan = split.ok ? split : null;
  const splitInfo = splitPlan ? POOLS[splitPlan.pool] : null;

  return (
    <div className="print-sheets">
      <article className="print-sheet print-sheet--workout">
        <header className="print-top">
          <div className="print-brand">
            <strong>SplitLab</strong>
            <span>Workout plan</span>
          </div>
          <span>{date}</span>
        </header>

        <h1 className="print-title">{name}</h1>
        <div className="print-pool-line">
          <strong className="print-pool-badge">
            {info.id} · {info.lengthLabel} pool
          </strong>
          <span>{info.name}</span>
          <span>·</span>
          <span>{summary.setCount} {summary.setCount === 1 ? 'set' : 'sets'}</span>
        </div>

        <div className="print-summary">
          <div>
            <span>Total distance</span>
            <strong>
              {formatNumber(summary.distance)} {info.unit}
            </strong>
          </div>
          <div>
            <span>Estimated duration</span>
            <strong>{padded(summary.durationCs)}</strong>
          </div>
          <div>
            <span>Total repetitions</span>
            <strong>{formatNumber(summary.reps)}</strong>
          </div>
          <div>
            <span>Set blocks</span>
            <strong>{summary.setCount}</strong>
          </div>
        </div>

        {workout.blocks.length === 0 ? (
          <p className="print-empty">This workout has no sets yet.</p>
        ) : (
          SECTIONS.map((section) => {
            const blocks = workout.blocks.filter((block) => block.section === section.id);
            if (blocks.length === 0) return null;
            const stats = summary.sections[section.id];
            return (
              <section key={section.id} className="print-section">
                <div className="print-section-head">
                  <h2>{section.label}</h2>
                  <span>
                    {stats.sets} {stats.sets === 1 ? 'set' : 'sets'} · {formatNumber(stats.distance)}{' '}
                    {info.unit} · {padded(stats.durationCs)}
                  </span>
                </div>
                <table className="print-table print-workout-table">
                  <thead>
                    <tr>
                      <th scope="col">Set</th>
                      <th scope="col" className="print-num">
                        Target pace
                      </th>
                      <th scope="col" className="print-num">
                        Send-off
                      </th>
                      <th scope="col" className="print-num">
                        Rest
                      </th>
                      <th scope="col" className="print-num">
                        Target swim
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {blocks.map((block) => {
                      const schedule = summary.schedules[block.id];
                      const hasStrategy =
                        block.negativeSplit.enabled ||
                        block.descending.enabled ||
                        block.progressive.enabled;
                      const notes = block.notes.trim();
                      return (
                        <tr key={block.id} className="print-set-row">
                          <td>
                            <strong>
                              {block.reps} × {block.distance} {info.unit}{' '}
                              {strokeInfo(block.stroke).label}
                            </strong>
                            <div className="print-detail">
                              {intensityInfo(block.intensity).label}
                              {notes ? ` — ${notes}` : ''}
                            </div>
                            {hasStrategy ? (
                              <div className="print-detail print-detail--targets">
                                Targets: {printRepDetails(schedule)}
                              </div>
                            ) : null}
                          </td>
                          <td className="print-num print-nowrap">
                            {formatSmart(block.paceCs)} /100 {info.unit}
                          </td>
                          <td className="print-num print-nowrap">{padded(block.intervalCs)}</td>
                          <td className="print-num print-nowrap">{padded(baseRestCs(block))}</td>
                          <td className="print-num print-nowrap">{padded(schedule.baseTargetCs)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
            );
          })
        )}

        <footer className="print-foot">
          <strong>
            Total workout distance: {formatNumber(summary.distance)} {info.unit}
          </strong>
          <span>
            Estimated duration {padded(summary.durationCs)} · Time estimates use each set&apos;s
            send-off, including rest.
          </span>
        </footer>
      </article>

      {splitPlan && splitInfo ? (
        <article className="print-sheet print-sheet--splits">
          <header className="print-top">
            <div className="print-brand">
              <strong>SplitLab</strong>
              <span>Split plan</span>
            </div>
            <span>{date}</span>
          </header>

          <h1 className="print-title">{name}</h1>
          <p className="print-plan-subtitle">
            {strategyLabel(splitPlan.strategy)} · {splitPlan.pool}
          </p>
          <div className="print-pool-line">
            <strong className="print-pool-badge">
              {splitInfo.id} · {splitInfo.lengthLabel} pool
            </strong>
            <span>{splitInfo.name}</span>
            <span>·</span>
            <span>
              {formatNumber(splitPlan.totalDistance)} {splitInfo.unit} · {splitPlan.segments}{' '}
              {splitPlan.segments === 1 ? 'split' : 'splits'}
            </span>
          </div>

          <div className="print-summary">
            <div>
              <span>Target finish</span>
              <strong>{formatSplitTime(splitPlan.targetCs)}</strong>
            </div>
            <div>
              <span>Average pace /100</span>
              <strong>{formatSplitTime(splitPlan.avgPace100Cs)}</strong>
            </div>
            <div>
              <span>Total distance</span>
              <strong>
                {formatNumber(splitPlan.totalDistance)} {splitInfo.unit}
              </strong>
            </div>
            <div>
              <span>Splits</span>
              <strong>{splitPlan.segments}</strong>
            </div>
          </div>

          <section className="print-section">
            <div className="print-section-head">
              <h2>Split table</h2>
              <span>
                {splitPlan.splitInterval} {splitInfo.unit} splits · Target pace /100 {splitInfo.unit}
              </span>
            </div>
            <SplitPrintTable plan={splitPlan} />
          </section>

          <footer className="print-foot">
            <strong>
              Final cumulative time: {formatSplitTime(splitPlan.targetCs)} — target finish time:{' '}
              {formatSplitTime(splitPlan.targetCs)}
            </strong>
            <span>Times are shown to hundredths of a second (M:SS.hh).</span>
          </footer>
        </article>
      ) : null}
    </div>
  );
}
