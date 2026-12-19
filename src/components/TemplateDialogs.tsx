import { Gauge, Sunrise, Waves, Wind, Zap, type LucideIcon } from 'lucide-react';
import type { PoolId, SectionId } from '../types';
import { POOLS } from '../lib/pools';
import { formatNumber, sectionInfo, strokeInfo, summarizeWorkout } from '../lib/swim';
import {
  PRESETS,
  TEMPLATES,
  type PresetDef,
  type TemplateDef,
} from '../lib/templates';
import { formatSmart, formatTimeCs } from '../lib/time';
import { Button, Dialog } from './ui';

interface TemplateDialogProps {
  open: boolean;
  pool: PoolId;
  onClose: () => void;
  onPick: (template: TemplateDef) => void;
}

export function TemplateDialog({ open, pool, onClose, onPick }: TemplateDialogProps) {
  const info = POOLS[pool];
  const icons: Record<TemplateDef['id'], LucideIcon> = {
    warmup: Sunrise,
    aerobic: Waves,
    threshold: Gauge,
    sprint: Zap,
    cooldown: Wind,
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      eyebrow="Quick-add"
      title="Workout templates"
      description="Start from a proven shape, then edit any field to make it yours. Distances always match your pool."
      size="lg"
    >
      <div className="template-grid">
        {TEMPLATES.map((template) => {
          const blocks = template.build();
          const summary = summarizeWorkout(blocks);
          const Icon = icons[template.id];
          const sectionLabel = sectionInfo(template.section).label;
          return (
            <article key={template.id} className="template-card">
              <div className="template-card-head">
                <span className={`template-icon template-icon--${template.id}`} aria-hidden="true">
                  <Icon size={19} strokeWidth={2} />
                </span>
                <div>
                  <h3>{template.title}</h3>
                  <p>{template.summary}</p>
                </div>
              </div>
              <ul className="template-sets">
                {blocks.map((block) => (
                  <li key={block.id}>
                    <span>
                      {block.reps} × {block.distance} {strokeInfo(block.stroke).short}
                    </span>
                    <span>@ {formatSmart(block.intervalCs)}</span>
                  </li>
                ))}
              </ul>
              <div className="template-card-foot">
                <span className="template-meta">
                  {sectionLabel} · {formatNumber(summary.distance)} {info.unit} ·{' '}
                  {formatTimeCs(summary.durationCs, { precision: 'auto', minutes: 'pad' })}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onPick(template)}
                  aria-label={`Add ${template.title} template to ${sectionLabel}`}
                >
                  Add template
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    </Dialog>
  );
}

interface PresetDialogProps {
  open: boolean;
  section: SectionId;
  pool: PoolId;
  onClose: () => void;
  onPick: (preset: PresetDef) => void;
}

export function PresetDialog({ open, section, pool, onClose, onPick }: PresetDialogProps) {
  const info = POOLS[pool];
  const sectionData = sectionInfo(section);
  const presets = PRESETS.filter((preset) => preset.section === section);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      eyebrow="Common swim sets"
      title={`Add to ${sectionData.label}`}
      description="Pick a common set. Every rep count, distance, pace and interval stays editable."
      size="md"
    >
      <div className="preset-list">
        {presets.map((preset) => {
          const blocks = preset.build();
          const summary = summarizeWorkout(blocks);
          return (
            <article key={preset.id} className="preset-row">
              <div className="preset-row-text">
                <h3>{preset.title}</h3>
                <p>{preset.summary}</p>
                <span className="preset-row-meta">
                  {formatNumber(summary.distance)} {info.unit} ·{' '}
                  {formatTimeCs(summary.durationCs, { precision: 'auto', minutes: 'pad' })}
                </span>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onPick(preset)}
                aria-label={`Add ${preset.title} preset`}
              >
                Add preset
              </Button>
            </article>
          );
        })}
      </div>
    </Dialog>
  );
}
