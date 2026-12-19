import type { PoolId, SwimBlock } from '../types';
import { POOLS } from './pools';
import type { SplitSuccess } from './splits';
import { strategyLabel } from './splits';
import {
  baseRestCs,
  formatNumber,
  formatRepScheduleLine,
  intensityInfo,
  normalizeWorkoutName,
  SECTIONS,
  strokeInfo,
  type WorkoutSummary,
} from './swim';
import { formatSmart, formatSplitTime, formatTimeCs } from './time';

export interface WorkoutExportData {
  name: string;
  pool: PoolId;
  blocks: SwimBlock[];
  summary: WorkoutSummary;
}

export interface SplitExportData {
  name: string;
  schedule: SplitSuccess;
}

export function slugify(input: string): string {
  const slug = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || 'splitlab-workout';
}

export function csvEscape(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function rowsToCsv(rows: unknown[][]): string {
  const body = rows.map((row) => row.map((cell) => csvEscape(cell)).join(',')).join('\r\n');
  return `\uFEFF${body}\r\n`;
}

function poolExportLabel(pool: PoolId): string {
  const info = POOLS[pool];
  return `${info.id} (${info.name}, ${info.lengthLabel} pool)`;
}

function padded(cs: number): string {
  return formatTimeCs(cs, { precision: 'auto', minutes: 'pad' });
}

/** CSV for the current workout: metadata, one row per set, and every required field. */
export function buildWorkoutCsv(data: WorkoutExportData): string {
  const name = normalizeWorkoutName(data.name);
  const info = POOLS[data.pool];
  const rows: unknown[][] = [
    ['SplitLab Workout'],
    ['Workout', name],
    ['Pool Format', poolExportLabel(data.pool)],
    ['Total Workout Distance', `${formatNumber(data.summary.distance)} ${info.unit}`],
    ['Estimated Duration', padded(data.summary.durationCs)],
    ['Total Sets', data.summary.setCount],
    ['Total Repetitions', data.summary.reps],
    [],
    [
      'Section',
      'Set #',
      'Repetitions',
      'Distance',
      'Unit',
      'Stroke',
      'Intensity',
      `Target Pace (/100 ${info.unit})`,
      'Interval',
      'Rest',
      'Send-off',
      'Target Swim Time',
      'Notes',
      'Rep Targets',
    ],
  ];

  let setNumber = 0;
  for (const section of SECTIONS) {
    for (const block of data.blocks.filter((item) => item.section === section.id)) {
      setNumber += 1;
      const schedule = data.summary.schedules[block.id];
      const hasStrategy =
        block.negativeSplit.enabled || block.descending.enabled || block.progressive.enabled;
      rows.push([
        section.label,
        setNumber,
        block.reps,
        block.distance,
        info.unit,
        strokeInfo(block.stroke).label,
        intensityInfo(block.intensity).label,
        formatSmart(block.paceCs),
        padded(block.intervalCs),
        padded(baseRestCs(block)),
        padded(block.intervalCs),
        padded(schedule?.baseTargetCs ?? 0),
        block.notes,
        hasStrategy && schedule ? formatRepScheduleLine(schedule) : '',
      ]);
    }
  }

  rows.push([]);
  rows.push(['Total Workout Distance', `${formatNumber(data.summary.distance)} ${info.unit}`]);
  rows.push(['Estimated Duration', padded(data.summary.durationCs)]);
  return rowsToCsv(rows);
}

/** CSV for the generated split table. */
export function buildSplitsCsv(data: SplitExportData): string {
  const { schedule } = data;
  const info = POOLS[schedule.pool];
  const rows: unknown[][] = [
    ['SplitLab Split Plan'],
    ['Workout', normalizeWorkoutName(data.name)],
    ['Strategy', strategyLabel(schedule.strategy)],
    ['Pool Format', poolExportLabel(schedule.pool)],
    ['Total Distance', `${formatNumber(schedule.totalDistance)} ${info.unit}`],
    ['Split Interval', `${schedule.splitInterval} ${info.unit}`],
    ['Target Finish Time', formatSplitTime(schedule.targetCs)],
    ['Average Pace', `${formatSplitTime(schedule.avgPace100Cs)} /100 ${info.unit}`],
    ['Splits', schedule.segments],
    [],
    [
      'Split #',
      'Split Distance',
      'Unit',
      'Split Time',
      'Cumulative Distance',
      'Cumulative Time',
      `Target Pace (/100 ${info.unit})`,
    ],
  ];

  for (const row of schedule.rows) {
    rows.push([
      row.index,
      row.distance,
      info.unit,
      formatSplitTime(row.timeCs),
      row.cumulativeDistance,
      formatSplitTime(row.cumulativeCs),
      formatSplitTime(row.pace100Cs),
    ]);
  }

  rows.push([]);
  rows.push(['Final Cumulative Time', formatSplitTime(schedule.targetCs)]);
  rows.push(['Target Finish Time', formatSplitTime(schedule.targetCs)]);
  return rowsToCsv(rows);
}

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function downloadWorkoutCsv(data: WorkoutExportData): string {
  const filename = `${slugify(normalizeWorkoutName(data.name))}-workout.csv`;
  downloadBlob(filename, new Blob([buildWorkoutCsv(data)], { type: 'text/csv;charset=utf-8;' }));
  return filename;
}

export function downloadSplitsCsv(data: SplitExportData): string {
  const filename = `${slugify(normalizeWorkoutName(data.name))}-splits.csv`;
  downloadBlob(filename, new Blob([buildSplitsCsv(data)], { type: 'text/csv;charset=utf-8;' }));
  return filename;
}

/**
 * Print the always-rendered, print-only sheet via the browser's native dialog.
 * `data-print-mode` tells the print CSS which sheet to show.
 */
export function printSheetView(kind: 'workout' | 'splits', onError?: (error: unknown) => void): void {
  const root = document.documentElement;
  root.dataset.printMode = kind;

  const clear = () => {
    if (root.dataset.printMode === kind) delete root.dataset.printMode;
    window.removeEventListener('afterprint', handleAfterPrint);
  };
  const handleAfterPrint = () => clear();
  window.addEventListener('afterprint', handleAfterPrint);

  window.setTimeout(() => {
    try {
      window.print();
    } catch (error) {
      clear();
      onError?.(error);
      return;
    }
    // Some embedded browsers never fire afterprint; clear the mode shortly after.
    window.setTimeout(clear, 1500);
  }, 80);
}
