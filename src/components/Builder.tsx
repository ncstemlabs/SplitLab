import { useState } from 'react';
import {
  Check,
  ChevronDown,
  ListPlus,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Sunrise,
  Timer,
  Wind,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { PoolId, SectionId, SwimBlock } from '../types';
import { POOLS } from '../lib/pools';
import {
  formatNumber,
  SECTIONS,
  sectionInfo,
  type WorkoutSummary,
} from '../lib/swim';
import type { PresetDef, TemplateDef } from '../lib/templates';
import { formatTimeCs } from '../lib/time';
import { BlockCard } from './BlockCard';
import { PoolSelector } from './PoolSelector';
import { Preview } from './Preview';
import { PresetDialog, TemplateDialog } from './TemplateDialogs';
import { Button, IconButton, type ToastTone } from './ui';

interface BuilderProps {
  pool: PoolId;
  name: string;
  blocks: SwimBlock[];
  summary: WorkoutSummary;
  currentSavedId: string | null;
  isSavedClean: boolean;
  onNameChange: (name: string) => void;
  onPoolChange: (pool: PoolId) => void;
  onAddSet: (section: SectionId) => void;
  onAddBlocks: (blocks: SwimBlock[]) => void;
  onUpdateBlock: (id: string, updater: (block: SwimBlock) => SwimBlock) => void;
  onDeleteBlock: (id: string) => void;
  onDuplicateBlock: (id: string) => void;
  onMoveBlock: (id: string, direction: -1 | 1) => void;
  onSave: () => void;
  onOpenSendOff: () => void;
  notify: (message: string, tone?: ToastTone) => void;
}

const SECTION_ICONS: Record<SectionId, LucideIcon> = {
  warmup: Sunrise,
  main: Zap,
  cooldown: Wind,
};

export function Builder({
  pool,
  name,
  blocks,
  summary,
  currentSavedId,
  isSavedClean,
  onNameChange,
  onPoolChange,
  onAddSet,
  onAddBlocks,
  onUpdateBlock,
  onDeleteBlock,
  onDuplicateBlock,
  onMoveBlock,
  onSave,
  onOpenSendOff,
  notify,
}: BuilderProps) {
  const [collapsed, setCollapsed] = useState<Record<SectionId, boolean>>({
    warmup: false,
    main: false,
    cooldown: false,
  });
  const [templateOpen, setTemplateOpen] = useState(false);
  const [presetSection, setPresetSection] = useState<SectionId | null>(null);

  const info = POOLS[pool];
  // Unique set numbers across the whole workout, matching the CSV export and
  // keeping accessible control names distinct between sections.
  const blockOrder = new Map(blocks.map((block, order) => [block.id, order]));
  const duration = formatTimeCs(summary.durationCs, { precision: 'auto', minutes: 'pad' });
  const titleLength = Math.min(32, Math.max(12, (name || 'Untitled Workout').length + 1));
  const totalDistance = summary.distance || 1;

  const saveLabel = isSavedClean ? 'Saved' : currentSavedId ? 'Save changes' : 'Save workout';

  const setSectionCollapsed = (section: SectionId, value: boolean) => {
    setCollapsed((previous) => ({ ...previous, [section]: value }));
  };

  const handleAddSet = (section: SectionId) => {
    setSectionCollapsed(section, false);
    onAddSet(section);
  };

  const handlePickTemplate = (template: TemplateDef) => {
    onAddBlocks(template.build());
    setSectionCollapsed(template.section, false);
    setTemplateOpen(false);
    notify(`${template.title} added to ${sectionInfo(template.section).label}.`, 'success');
  };

  const handlePickPreset = (preset: PresetDef) => {
    if (!presetSection) return;
    onAddBlocks(preset.build());
    setSectionCollapsed(preset.section, false);
    setPresetSection(null);
    notify(`${preset.title} added to ${sectionInfo(preset.section).label}.`, 'success');
  };

  return (
    <div className="page builder-page">
      <div className="page-head">
        <div className="page-head-main">
          <div className="eyebrow">Set Builder</div>
          <div className="title-row">
            <input
              className="workout-title-input"
              type="text"
              value={name}
              maxLength={60}
              placeholder="Untitled Workout"
              aria-label="Workout name"
              autoComplete="off"
              spellCheck={false}
              style={{ width: `${titleLength}ch` }}
              onChange={(event) => onNameChange(event.target.value)}
            />
            <Pencil size={17} strokeWidth={2} className="title-pencil" aria-hidden="true" />
          </div>
          <p className="page-sub">
            Build your session set by set. Distance, reps and duration update as you edit.
          </p>
        </div>

        <div className="builder-actions">
          <Button variant="secondary" icon={Sparkles} onClick={() => setTemplateOpen(true)}>
            Templates
          </Button>
          <Button variant="secondary" icon={Timer} onClick={onOpenSendOff}>
            Send-off &amp; Rest
          </Button>
          <Button
            variant={isSavedClean ? 'secondary' : 'primary'}
            icon={isSavedClean ? Check : Save}
            disabled={isSavedClean}
            onClick={onSave}
            title={isSavedClean ? 'This workout is saved' : undefined}
          >
            {saveLabel}
          </Button>
        </div>
      </div>

      <section className="overview-card" aria-label="Workout overview">
        <div className="overview-pool">
          <span className="overline">Pool format</span>
          <PoolSelector pool={pool} onChange={onPoolChange} />
          <p className="pool-caption">
            {info.name} · {info.lengthLabel} lengths
          </p>
        </div>

        <div className="overview-stats">
          <div className="overview-stat">
            <span className="overview-stat-label">Total distance</span>
            <span className="overview-stat-value">
              {formatNumber(summary.distance)} <small>{info.unit}</small>
            </span>
          </div>
          <div className="overview-stat">
            <span className="overview-stat-label">Estimated time</span>
            <span className="overview-stat-value">{duration}</span>
          </div>
          <div className="overview-stat">
            <span className="overview-stat-label">Total reps</span>
            <span className="overview-stat-value">{formatNumber(summary.reps)}</span>
          </div>
          <div className="overview-stat">
            <span className="overview-stat-label">Set blocks</span>
            <span className="overview-stat-value">{summary.setCount}</span>
          </div>
        </div>

        <div className="overview-structure">
          <span className="overline overview-structure-label">Structure</span>
          {summary.distance > 0 ? (
            <>
              <div
                className="structure-bar"
                role="img"
                aria-label={`Workout structure: ${SECTIONS.filter((s) => summary.sections[s.id].distance > 0)
                  .map((s) => `${s.label} ${formatNumber(summary.sections[s.id].distance)} ${info.unit}`)
                  .join(', ')}`}
              >
                {SECTIONS.map((section) => {
                  const stats = summary.sections[section.id];
                  if (stats.distance <= 0) return null;
                  return (
                    <span
                      key={section.id}
                      className={`structure-seg structure-seg--${section.id}`}
                      style={{ width: `${(stats.distance / totalDistance) * 100}%` }}
                    />
                  );
                })}
              </div>
              <div className="structure-legend">
                {SECTIONS.map((section) => {
                  const stats = summary.sections[section.id];
                  if (stats.distance <= 0) return null;
                  return (
                    <span key={section.id} className="structure-legend-item">
                      <span className={`structure-dot structure-dot--${section.id}`} aria-hidden="true" />
                      {section.label} · {formatNumber(stats.distance)} {info.unit}
                    </span>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="structure-empty">Add sets to see how your session is balanced.</p>
          )}
        </div>
      </section>

      <div className="builder-grid">
        <div className="sections-stack">
          {SECTIONS.map((section) => {
            const sectionBlocks = blocks.filter((block) => block.section === section.id);
            const stats = summary.sections[section.id];
            const Icon = SECTION_ICONS[section.id];
            const isCollapsed = collapsed[section.id];
            return (
              <section
                key={section.id}
                className={`section-card section-card--${section.id}`}
                aria-label={`${section.label} section`}
              >
                <header className="section-head">
                  <span className={`section-icon section-icon--${section.id}`} aria-hidden="true">
                    <Icon size={18} strokeWidth={2} />
                  </span>
                  <div className="section-title-group">
                    <h2>{section.label}</h2>
                    <p>
                      {stats.sets} {stats.sets === 1 ? 'set' : 'sets'} ·{' '}
                      {formatNumber(stats.distance)} {info.unit}
                      {stats.sets > 0 ? ` · ${formatTimeCs(stats.durationCs, { precision: 'auto', minutes: 'pad' })}` : ''}
                    </p>
                  </div>
                  <IconButton
                    label={isCollapsed ? `Expand ${section.label}` : `Collapse ${section.label}`}
                    aria-expanded={!isCollapsed}
                    aria-controls={`section-body-${section.id}`}
                    onClick={() => setSectionCollapsed(section.id, !isCollapsed)}
                  >
                    <ChevronDown
                      size={18}
                      className={`chevron ${isCollapsed ? 'chevron--collapsed' : ''}`}
                      aria-hidden="true"
                    />
                  </IconButton>
                </header>

                {!isCollapsed ? (
                  <div className="section-body" id={`section-body-${section.id}`}>
                    {sectionBlocks.length === 0 ? (
                      <div className="section-empty">
                        <p>{section.emptyText}</p>
                        <div className="section-empty-actions">
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={Plus}
                            onClick={() => handleAddSet(section.id)}
                          >
                            Add set
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={Sparkles}
                            onClick={() => setPresetSection(section.id)}
                          >
                            Use a preset
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="blocks-stack">
                        {sectionBlocks.map((block, index) => (
                          <BlockCard
                            key={block.id}
                            block={block}
                            index={blockOrder.get(block.id) ?? 0}
                            pool={pool}
                            schedule={summary.schedules[block.id]}
                            isFirst={index === 0}
                            isLast={index === sectionBlocks.length - 1}
                            onUpdate={onUpdateBlock}
                            onDelete={onDeleteBlock}
                            onDuplicate={onDuplicateBlock}
                            onMove={onMoveBlock}
                          />
                        ))}
                      </div>
                    )}

                    {sectionBlocks.length > 0 ? (
                      <div className="section-foot">
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Plus}
                          className="add-set-btn"
                          onClick={() => handleAddSet(section.id)}
                        >
                          Add set
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={ListPlus}
                          className="preset-btn"
                          onClick={() => setPresetSection(section.id)}
                        >
                          Presets
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>

        <Preview name={name} pool={pool} blocks={blocks} summary={summary} />
      </div>

      <TemplateDialog
        open={templateOpen}
        pool={pool}
        onClose={() => setTemplateOpen(false)}
        onPick={handlePickTemplate}
      />
      <PresetDialog
        open={presetSection !== null}
        section={presetSection ?? 'main'}
        pool={pool}
        onClose={() => setPresetSection(null)}
        onPick={handlePickPreset}
      />
    </div>
  );
}
