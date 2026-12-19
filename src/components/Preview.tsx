import { Waves } from 'lucide-react';
import type { PoolId, SwimBlock } from '../types';
import { POOLS } from '../lib/pools';
import {
  blockStrategyNotes,
  formatNumber,
  intensityInfo,
  SECTIONS,
  strokeInfo,
  type BlockSchedule,
  type WorkoutSummary,
} from '../lib/swim';
import { formatSmart, formatTimeCs } from '../lib/time';

interface PreviewProps {
  name: string;
  pool: PoolId;
  blocks: SwimBlock[];
  summary: WorkoutSummary;
}

function targetSequence(block: SwimBlock, schedule: BlockSchedule): string | null {
  if (!block.descending.enabled && !block.progressive.enabled) return null;
  const first = schedule.reps.slice(0, 8).map((rep) => formatSmart(rep.targetCs));
  const text = first.join(' → ');
  return schedule.reps.length > 8 ? `${text} → …` : text;
}

export function Preview({ name, pool, blocks, summary }: PreviewProps) {
  const info = POOLS[pool];
  const displayName = name.trim() || 'Untitled Workout';
  const duration = formatTimeCs(summary.durationCs, { precision: 'auto', minutes: 'pad' });

  return (
    <aside className="preview-card" aria-label="Live workout preview">
      <div className="preview-top">
        <span className="preview-eyebrow">
          <span className="live-dot" aria-hidden="true" />
          Live preview
        </span>
        <span className="preview-pool">
          {info.id} · {info.lengthLabel}
        </span>
      </div>

      {blocks.length === 0 ? (
        <div className="preview-empty">
          <span className="preview-empty-icon" aria-hidden="true">
            <Waves size={24} strokeWidth={1.8} />
          </span>
          <h2>Your workout will appear here</h2>
          <p>Add a set or pick a template. The preview updates as you type.</p>
        </div>
      ) : (
        <>
          <div className="preview-heading">
            <h2 className="preview-title">{displayName}</h2>
            <p className="preview-sub">
              {info.name} · {summary.setCount} {summary.setCount === 1 ? 'set' : 'sets'} ·{' '}
              {summary.reps} reps
            </p>
          </div>

          <div className="preview-rule" />

          <div className="preview-sections">
            {SECTIONS.map((section) => {
              const sectionBlocks = blocks.filter((block) => block.section === section.id);
              if (sectionBlocks.length === 0) return null;
              const stats = summary.sections[section.id];
              return (
                <section key={section.id} className="preview-section">
                  <div className="preview-section-head">
                    <span className={`section-mark section-mark--${section.id}`} aria-hidden="true" />
                    <h3>{section.label}</h3>
                    <span className="preview-section-meta">
                      {stats.sets} {stats.sets === 1 ? 'set' : 'sets'} · {formatNumber(stats.distance)}{' '}
                      {info.unit}
                    </span>
                  </div>

                  {sectionBlocks.map((block) => {
                    const schedule = summary.schedules[block.id];
                    const strategy = blockStrategyNotes(block, schedule);
                    const targets = targetSequence(block, schedule);
                    return (
                      <article key={block.id} className="preview-set">
                        <div className="preview-set-line">
                          <span className="preview-set-title">
                            {block.reps} × {block.distance} {strokeInfo(block.stroke).label}
                          </span>
                          <span className="preview-set-interval">@ {formatSmart(block.intervalCs)}</span>
                        </div>
                        <div className="preview-set-meta">
                          <span className="intensity-label">
                            <span className={`intensity-dot intensity-dot--${block.intensity}`} aria-hidden="true" />
                            {intensityInfo(block.intensity).label}
                          </span>
                          <span>Target {formatSmart(schedule.baseTargetCs)}</span>
                          <span>Rest {formatSmart(schedule.baseRestCs)}</span>
                        </div>
                        {strategy.length > 0 ? (
                          <div className="preview-strategy">{strategy.join(' · ')}</div>
                        ) : null}
                        {targets ? (
                          <div className="preview-targets">
                            <span>Targets</span> {targets}
                          </div>
                        ) : null}
                        {block.notes.trim() ? <p className="preview-note">{block.notes.trim()}</p> : null}
                      </article>
                    );
                  })}
                </section>
              );
            })}
          </div>

          <div className="preview-footer">
            <div>
              <span>Total distance</span>
              <strong>
                {formatNumber(summary.distance)} <em>{info.unit}</em>
              </strong>
            </div>
            <div>
              <span>Estimated time</span>
              <strong>{duration}</strong>
            </div>
          </div>
          <p className="preview-footnote">Estimated time is the sum of each set&apos;s send-offs, including rest.</p>
        </>
      )}
    </aside>
  );
}
