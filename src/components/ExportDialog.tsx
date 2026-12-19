import { useEffect, useState } from 'react';
import {
  AlertCircle,
  FileSpreadsheet,
  FileText,
  Lock,
  Printer,
  type LucideIcon,
} from 'lucide-react';
import type { WorkoutExportData } from '../lib/export';
import {
  downloadSplitsCsv,
  downloadWorkoutCsv,
} from '../lib/export';
import { downloadSplitsPdf, downloadWorkoutPdf } from '../lib/pdf';
import { POOLS } from '../lib/pools';
import { strategyLabel, type SplitResult, type SplitSuccess } from '../lib/splits';
import { formatNumber, normalizeWorkoutName } from '../lib/swim';
import { formatSplitTime, formatTimeCs } from '../lib/time';
import { Button, Dialog, Segmented, type ToastTone } from './ui';

type ExportTab = 'workout' | 'splits';

interface ExportDialogProps {
  open: boolean;
  onClose: () => void;
  initialTab: ExportTab;
  workout: WorkoutExportData;
  split: SplitResult;
  notify: (message: string, tone?: ToastTone) => void;
  onPrint: (kind: ExportTab) => void;
}

interface ExportAction {
  id: string;
  title: string;
  description: string;
  buttonLabel: string;
  icon: LucideIcon;
  loading?: boolean;
  onClick: () => void;
}

function ActionRow({ action }: { action: ExportAction }) {
  const Icon = action.icon;
  return (
    <article className="export-row">
      <span className="export-row-icon" aria-hidden="true">
        <Icon size={19} strokeWidth={2} />
      </span>
      <div className="export-row-text">
        <h3>{action.title}</h3>
        <p>{action.description}</p>
      </div>
      <Button
        variant="secondary"
        size="sm"
        loading={action.loading}
        disabled={Boolean(action.loading)}
        onClick={action.onClick}
        className="export-row-btn"
      >
        {action.buttonLabel}
      </Button>
    </article>
  );
}

export function ExportDialog({
  open,
  onClose,
  initialTab,
  workout,
  split,
  notify,
  onPrint,
}: ExportDialogProps) {
  const [tab, setTab] = useState<ExportTab>(initialTab);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setBusy(null);
    }
  }, [open, initialTab]);

  const info = POOLS[workout.pool];
  const workoutName = normalizeWorkoutName(workout.name);
  const workoutEmpty = workout.blocks.length === 0;
  const workoutDuration = formatTimeCs(workout.summary.durationCs, {
    precision: 'auto',
    minutes: 'pad',
  });

  const handleWorkoutCsv = () => {
    try {
      const filename = downloadWorkoutCsv(workout);
      notify(`Workout CSV downloaded: ${filename}`, 'success');
    } catch {
      notify('Could not create the CSV file. Please try again.', 'error');
    }
  };

  const handleSplitsCsv = (plan: SplitSuccess) => {
    try {
      const filename = downloadSplitsCsv({ name: workoutName, schedule: plan });
      notify(`Split table CSV downloaded: ${filename}`, 'success');
    } catch {
      notify('Could not create the CSV file. Please try again.', 'error');
    }
  };

  const handleWorkoutPdf = async () => {
    setBusy('workout-pdf');
    try {
      const filename = await downloadWorkoutPdf(workout);
      notify(`Workout PDF downloaded: ${filename}`, 'success');
    } catch {
      notify('Could not create the PDF. Please try again or use Print.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const handleSplitsPdf = async (plan: SplitSuccess) => {
    setBusy('splits-pdf');
    try {
      const filename = await downloadSplitsPdf({ name: workoutName, schedule: plan });
      notify(`Split plan PDF downloaded: ${filename}`, 'success');
    } catch {
      notify('Could not create the PDF. Please try again or use Print.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const workoutActions: ExportAction[] = [
    {
      id: 'workout-csv',
      title: 'CSV spreadsheet',
      description:
        'One row per set with section, reps, distance, stroke, target pace, interval, rest, send-off and notes.',
      buttonLabel: 'Download CSV',
      icon: FileSpreadsheet,
      onClick: handleWorkoutCsv,
    },
    {
      id: 'workout-pdf',
      title: 'PDF document',
      description: 'A typeset plan with a summary, section tables and every set detail.',
      buttonLabel: busy === 'workout-pdf' ? 'Preparing…' : 'Download PDF',
      icon: FileText,
      loading: busy === 'workout-pdf',
      onClick: () => {
        void handleWorkoutPdf();
      },
    },
    {
      id: 'workout-print',
      title: 'Print',
      description: 'Opens your browser print dialog with a clean, black-and-white workout sheet.',
      buttonLabel: 'Print workout',
      icon: Printer,
      onClick: () => onPrint('workout'),
    },
  ];

  const splitPlan = split.ok ? split : null;
  const splitActions: ExportAction[] = splitPlan
    ? [
        {
          id: 'splits-csv',
          title: 'CSV spreadsheet',
          description:
            'Split number, distance, time, cumulative distance, cumulative time and target pace for every split.',
          buttonLabel: 'Download CSV',
          icon: FileSpreadsheet,
          onClick: () => handleSplitsCsv(splitPlan),
        },
        {
          id: 'splits-pdf',
          title: 'PDF document',
          description: 'A clean split table with summary cards, ready to print or share with a coach.',
          buttonLabel: busy === 'splits-pdf' ? 'Preparing…' : 'Download PDF',
          icon: FileText,
          loading: busy === 'splits-pdf',
          onClick: () => {
            void handleSplitsPdf(splitPlan);
          },
        },
        {
          id: 'splits-print',
          title: 'Print',
          description: 'Opens your browser print dialog with a print-only split table.',
          buttonLabel: 'Print split plan',
          icon: Printer,
          onClick: () => onPrint('splits'),
        },
      ]
    : [];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      eyebrow="Share & save"
      title="Export"
      description="Take your plan with you. Every file is generated in your browser."
      size="md"
    >
      <div className="export-body">
        <Segmented
          ariaLabel="Choose what to export"
          value={tab}
          onChange={setTab}
          fullWidth
          options={[
            { value: 'workout', label: 'Workout plan' },
            { value: 'splits', label: 'Split plan' },
          ]}
        />

        {tab === 'workout' ? (
          <div className="export-panel" role="tabpanel" aria-label="Workout plan export">
            <div className="export-summary">
              <div>
                <span className="overline">Workout plan</span>
                <h3>{workoutName}</h3>
              </div>
              <p>
                {info.id} · {info.lengthLabel} · {formatNumber(workout.summary.distance)}{' '}
                {info.unit} · {workoutDuration} · {workout.summary.setCount}{' '}
                {workout.summary.setCount === 1 ? 'set' : 'sets'}
              </p>
            </div>

            {workoutEmpty ? (
              <div className="export-unavailable" role="status">
                <span aria-hidden="true">
                  <AlertCircle size={20} />
                </span>
                <div>
                  <h3>No sets to export yet</h3>
                  <p>Add at least one set in Set Builder, then come back to export your workout.</p>
                </div>
              </div>
            ) : (
              <div className="export-actions">
                {workoutActions.map((action) => (
                  <ActionRow key={action.id} action={action} />
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="export-panel" role="tabpanel" aria-label="Split plan export">
            {splitPlan ? (
              <>
                <div className="export-summary">
                  <div>
                    <span className="overline">Split plan</span>
                    <h3>
                      {formatNumber(splitPlan.totalDistance)} {POOLS[splitPlan.pool].unit} ·{' '}
                      {strategyLabel(splitPlan.strategy)}
                    </h3>
                  </div>
                  <p>
                    Target {formatSplitTime(splitPlan.targetCs)} · {splitPlan.segments}{' '}
                    {splitPlan.segments === 1 ? 'split' : 'splits'} · {splitPlan.pool} ·{' '}
                    {POOLS[splitPlan.pool].lengthLabel}
                  </p>
                </div>
                <div className="export-actions">
                  {splitActions.map((action) => (
                    <ActionRow key={action.id} action={action} />
                  ))}
                </div>
              </>
            ) : (
              <div className="export-unavailable" role="status">
                <span aria-hidden="true">
                  <AlertCircle size={20} />
                </span>
                <div>
                  <h3>Split plan is not ready</h3>
                  <p>
                    {!split.ok
                      ? split.error
                      : 'Fix the split plan inputs in Split Generator, then come back to export.'}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        <p className="export-footnote">
          <Lock size={13} strokeWidth={2} aria-hidden="true" />
          Nothing is uploaded. CSV and PDF files are created locally in this browser.
        </p>
      </div>
    </Dialog>
  );
}
