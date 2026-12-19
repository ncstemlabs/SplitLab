import type { jsPDF as JsPdfDoc } from 'jspdf';
import type { WorkoutExportData, SplitExportData } from './export';
import { slugify } from './export';
import { POOLS } from './pools';
import { strategyLabel } from './splits';
import type { BlockSchedule } from './swim';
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
import { formatSecondsValue, formatSmart, formatSplitTime, formatTimeCs } from './time';

type RGB = [number, number, number];

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const M = 16;
const W = PAGE_WIDTH - M * 2;
const BOTTOM = PAGE_HEIGHT - 18;

const INK: RGB = [29, 29, 31];
const MUTED: RGB = [104, 104, 110];
const FAINT: RGB = [142, 142, 148];
const LINE: RGB = [226, 228, 233];
const SOFT: RGB = [247, 248, 250];
const SOFT_BLUE: RGB = [233, 244, 251];
const ACCENT: RGB = [11, 127, 194];
const ACCENT_DARK: RGB = [8, 95, 148];
const WHITE: RGB = [255, 255, 255];

function padded(cs: number): string {
  return formatTimeCs(cs, { precision: 'auto', minutes: 'pad' });
}

function fitFontSize(
  doc: JsPdfDoc,
  text: string,
  maxWidth: number,
  start: number,
  minimum = 6.5,
): number {
  let size = start;
  doc.setFontSize(size);
  while (doc.getTextWidth(text) > maxWidth && size > minimum) {
    size -= 0.4;
    doc.setFontSize(size);
  }
  return size;
}

function drawBrand(doc: JsPdfDoc, rightLabel: string): void {
  // Minimal swimming mark: rounded tile with a lane line and ripple bars.
  doc.setFillColor(...ACCENT);
  doc.roundedRect(M, 13, 7.6, 7.6, 2.1, 2.1, 'F');
  doc.setFillColor(...WHITE);
  doc.circle(M + 3.8, 16.1, 0.95, 'F');
  doc.roundedRect(M + 1.5, 18, 4.6, 0.65, 0.3, 0.3, 'F');
  doc.setFillColor(150, 208, 238);
  doc.roundedRect(M + 2.2, 18.95, 3.2, 0.55, 0.25, 0.25, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...INK);
  doc.text('SplitLab', M + 10.2, 17.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...MUTED);
  doc.text(rightLabel.toUpperCase(), PAGE_WIDTH - M, 16.9, { align: 'right' });

  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.25);
  doc.line(M, 24.5, PAGE_WIDTH - M, 24.5);
}

function drawContinuationHeader(doc: JsPdfDoc, title: string): number {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(...MUTED);
  const clipped = title.length > 64 ? `${title.slice(0, 61)}…` : title;
  doc.text(`SplitLab · ${clipped}`, M, 12.5);
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.25);
  doc.line(M, 15, PAGE_WIDTH - M, 15);
  return 21;
}

function drawSummaryCards(
  doc: JsPdfDoc,
  y: number,
  cards: Array<{ label: string; value: string }>,
): number {
  const gap = 3;
  const cardWidth = (W - gap * (cards.length - 1)) / cards.length;
  const height = 16.5;
  cards.forEach((card, index) => {
    const x = M + index * (cardWidth + gap);
    doc.setFillColor(...SOFT);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, y, cardWidth, height, 2.2, 2.2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.3);
    doc.setTextColor(...MUTED);
    doc.text(card.label.toUpperCase(), x + 3, y + 5.4);

    fitFontSize(doc, card.value, cardWidth - 6, 12.5, 8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...INK);
    doc.text(card.value, x + 3, y + 12.4);
  });
  return y + height;
}

function drawPoolPill(doc: JsPdfDoc, x: number, baseline: number, poolId: string, lengthLabel: string): number {
  const label = `${poolId} · ${lengthLabel} pool`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  const pillWidth = doc.getTextWidth(label) + 6;
  doc.setFillColor(...SOFT_BLUE);
  doc.roundedRect(x, baseline - 4.3, pillWidth, 6.2, 3.1, 3.1, 'F');
  doc.setTextColor(...ACCENT_DARK);
  doc.text(label, x + 3, baseline + 0.1);
  return pillWidth;
}

function pdfRepDetails(schedule: BlockSchedule, maxReps = 24): string {
  if (schedule.reps.length <= maxReps) return formatRepScheduleLine(schedule);
  const clipped: BlockSchedule = { ...schedule, reps: schedule.reps.slice(0, maxReps) };
  return `${formatRepScheduleLine(clipped)} · … +${schedule.reps.length - maxReps} more reps`;
}

function finalizeFooters(doc: JsPdfDoc, leftFooter: string): void {
  const total = doc.getNumberOfPages();
  for (let page = 1; page <= total; page += 1) {
    doc.setPage(page);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...FAINT);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.25);
    doc.line(M, PAGE_HEIGHT - 13.5, PAGE_WIDTH - M, PAGE_HEIGHT - 13.5);
    const clipped = leftFooter.length > 78 ? `${leftFooter.slice(0, 75)}…` : leftFooter;
    doc.text(clipped, M, PAGE_HEIGHT - 9.2);
    doc.text(`Page ${page} of ${total}`, PAGE_WIDTH - M, PAGE_HEIGHT - 9.2, { align: 'right' });
  }
}

interface SectionRow {
  title: string;
  description: string;
  pace: string;
  sendOff: string;
  rest: string;
  target: string;
  details: string;
}

function sectionRows(
  summary: WorkoutSummary,
  blocks: WorkoutExportData['blocks'],
  unit: string,
): SectionRow[] {
  return blocks.map((block) => {
    const schedule = summary.schedules[block.id];
    const intensity = intensityInfo(block.intensity);
    const hasStrategy =
      block.negativeSplit.enabled || block.descending.enabled || block.progressive.enabled;
    return {
      title: `${block.reps} × ${block.distance} ${unit} ${strokeInfo(block.stroke).label}`,
      description: `${intensity.label}${block.notes.trim() ? ` — ${block.notes.trim()}` : ''}`,
      pace: `${formatSmart(block.paceCs)} /100`,
      sendOff: padded(block.intervalCs),
      rest: padded(baseRestCs(block)),
      target: padded(schedule.baseTargetCs),
      details: hasStrategy ? `Targets: ${pdfRepDetails(schedule)}` : '',
    };
  });
}

function buildWorkoutPdf(doc: JsPdfDoc, data: WorkoutExportData): void {
  const info = POOLS[data.pool];
  const name = normalizeWorkoutName(data.name);
  const { summary } = data;
  let y = 34;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(...INK);
  const titleLines = doc.splitTextToSize(name, W) as string[];
  titleLines.slice(0, 2).forEach((line) => {
    doc.text(line, M, y + 4);
    y += 8.6;
  });
  y += 1.5;

  const pillWidth = drawPoolPill(doc, M, y, info.id, info.lengthLabel);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(...MUTED);
  doc.text(
    `${info.name} · ${summary.setCount} ${summary.setCount === 1 ? 'set' : 'sets'} · ${formatNumber(summary.distance)} ${info.unit} total`,
    M + pillWidth + 2.5,
    y + 0.1,
  );
  y += 9;

  y = drawSummaryCards(doc, y, [
    { label: 'Total distance', value: `${formatNumber(summary.distance)} ${info.unit}` },
    { label: 'Estimated duration', value: padded(summary.durationCs) },
    { label: 'Total repetitions', value: formatNumber(summary.reps) },
    { label: 'Set blocks', value: formatNumber(summary.setCount) },
  ]);
  y += 7;

  const colSet = M + 2.5;
  const colSetWidth = 68;
  const colPaceRight = M + 104;
  const colSendRight = M + 127;
  const colRestRight = M + 147;
  const colTargetRight = M + 175.5;

  let printedSections = 0;

  for (const section of SECTIONS) {
    const blocks = data.blocks.filter((block) => block.section === section.id);
    if (blocks.length === 0) continue;
    const stats = summary.sections[section.id];
    const rows = sectionRows(summary, blocks, info.unit);

    const drawSectionChrome = () => {
      doc.setFillColor(...ACCENT);
      doc.roundedRect(M, y - 0.4, 1.3, 5.3, 0.6, 0.6, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.6);
      doc.setTextColor(...INK);
      doc.text(section.label.toUpperCase(), M + 4.5, y + 3.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.9);
      doc.setTextColor(...MUTED);
      const meta = `${stats.sets} ${stats.sets === 1 ? 'set' : 'sets'} · ${formatNumber(stats.distance)} ${info.unit} · ${padded(stats.durationCs)}`;
      doc.text(meta, PAGE_WIDTH - M, y + 3.5, { align: 'right' });
      y += 7.4;

      doc.setFillColor(...SOFT);
      doc.roundedRect(M, y, W, 6.2, 1.1, 1.1, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(...MUTED);
      doc.text('SET', colSet, y + 4.25);
      doc.text('TARGET PACE', colPaceRight, y + 4.25, { align: 'right' });
      doc.text('SEND-OFF', colSendRight, y + 4.25, { align: 'right' });
      doc.text('REST', colRestRight, y + 4.25, { align: 'right' });
      doc.text('TARGET', colTargetRight, y + 4.25, { align: 'right' });
      doc.setDrawColor(...LINE);
      doc.setLineWidth(0.25);
      doc.line(M, y + 6.2, PAGE_WIDTH - M, y + 6.2);
      y += 6.2;
    };

    if (y + 34 > BOTTOM) {
      doc.addPage();
      y = drawContinuationHeader(doc, name) + 2;
    }
    if (printedSections > 0) y += 2.5;
    printedSections += 1;
    drawSectionChrome();

    for (const row of rows) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      const titleLinesForRow = doc.splitTextToSize(row.title, colSetWidth) as string[];

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      const descriptionLines = row.description
        ? (doc.splitTextToSize(row.description, colSetWidth) as string[])
        : [];
      doc.setFontSize(7.2);
      const detailLines = row.details
        ? (doc.splitTextToSize(row.details, colSetWidth) as string[])
        : [];

      const titleHeight = titleLinesForRow.length * 4.05;
      const descriptionHeight = descriptionLines.length * 3.45;
      const detailHeight = detailLines.length * 3.3;
      const rowHeight = Math.max(10.2, 5.2 + titleHeight + descriptionHeight + detailHeight + 2.4);

      if (y + rowHeight > BOTTOM) {
        doc.addPage();
        y = drawContinuationHeader(doc, name) + 2;
        drawSectionChrome();
      }

      const rowTop = y;
      let textY = rowTop + 4.6;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...INK);
      if (titleLinesForRow.length > 1) {
        doc.setFontSize(8.4);
      }
      titleLinesForRow.forEach((line) => {
        doc.text(line, colSet, textY);
        textY += titleLinesForRow.length > 1 ? 3.8 : 4.05;
      });

      // Numeric columns align with the first line of the set description.
      const valueBaseline = rowTop + 4.5;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...INK);
      doc.text(row.pace, colPaceRight, valueBaseline, { align: 'right' });
      doc.text(row.sendOff, colSendRight, valueBaseline, { align: 'right' });
      doc.text(row.rest, colRestRight, valueBaseline, { align: 'right' });
      doc.text(row.target, colTargetRight, valueBaseline, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      if (descriptionLines.length > 0) {
        doc.setFontSize(7.4);
        doc.setTextColor(...MUTED);
        descriptionLines.forEach((line) => {
          doc.text(line, colSet, textY + 0.1);
          textY += 3.45;
        });
      }
      if (detailLines.length > 0) {
        doc.setFontSize(7.2);
        doc.setTextColor(...ACCENT_DARK);
        detailLines.forEach((line) => {
          doc.text(line, colSet, textY + 0.1);
          textY += 3.3;
        });
      }

      doc.setDrawColor(...LINE);
      doc.setLineWidth(0.22);
      doc.line(M, rowTop + rowHeight, PAGE_WIDTH - M, rowTop + rowHeight);
      y = rowTop + rowHeight;
    }

    y += 4;
  }

  finalizeFooters(doc, `${name} · ${info.id} (${info.lengthLabel}) · Total ${formatNumber(summary.distance)} ${info.unit} · Est. ${padded(summary.durationCs)}`);
}

function buildSplitsPdf(doc: JsPdfDoc, data: SplitExportData): void {
  const { schedule } = data;
  const info = POOLS[schedule.pool];
  const name = normalizeWorkoutName(data.name);
  let y = 34;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.setTextColor(...INK);
  const titleLines = doc.splitTextToSize(name, W) as string[];
  titleLines.slice(0, 2).forEach((line) => {
    doc.text(line, M, y + 4);
    y += 8.3;
  });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...ACCENT_DARK);
  doc.text('Split Plan', M, y + 3);
  y += 8;

  const pillWidth = drawPoolPill(doc, M, y, info.id, info.lengthLabel);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(...MUTED);
  doc.text(
    `${strategyLabel(schedule.strategy)} · ${schedule.segments} ${schedule.segments === 1 ? 'split' : 'splits'} · ${formatNumber(schedule.totalDistance)} ${info.unit}`,
    M + pillWidth + 2.5,
    y + 0.1,
  );
  y += 9;

  y = drawSummaryCards(doc, y, [
    { label: 'Target finish', value: formatSplitTime(schedule.targetCs) },
    { label: `Average pace /100 ${info.unit}`, value: formatSplitTime(schedule.avgPace100Cs) },
    { label: 'Total distance', value: `${formatNumber(schedule.totalDistance)} ${info.unit}` },
    { label: 'Splits', value: String(schedule.segments) },
  ]);
  y += 6;

  let paceNote: string;
  if (schedule.strategy === 'even') {
    paceNote = 'Even splits — every split is swum at the same pace.';
  } else if (schedule.strategy === 'custom') {
    paceNote = 'Custom pace progression — the final split adjusts so the total stays exact.';
  } else {
    const verb = schedule.strategy === 'negative' ? 'faster' : 'slower';
    const perSplit = `${formatSecondsValue(schedule.effectiveStepCs)} s per 100 ${verb} per split`;
    paceNote =
      schedule.segments <= 1
        ? 'Add more splits to shape the pace progression.'
        : `Pace change: ${perSplit}${schedule.stepClamped ? ' (limited so every split stays valid)' : ''}.`;
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(...MUTED);
  const noteLines = doc.splitTextToSize(paceNote, W) as string[];
  noteLines.forEach((line) => {
    doc.text(line, M, y + 2.5);
    y += 4;
  });
  y += 4;

  const edges = [M + 10, M + 45, M + 82, M + 122, M + 153, M + 175.5];
  const drawTableHeader = () => {
    doc.setFillColor(...SOFT);
    doc.roundedRect(M, y, W, 6.4, 1.1, 1.1, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(...MUTED);
    const labels = ['#', 'SPLIT', 'TIME', 'CUM. DISTANCE', 'CUM. TIME', 'PACE /100'];
    labels.forEach((label, index) => {
      doc.text(label, edges[index], y + 4.35, { align: 'right' });
    });
    y += 6.4;
  };

  if (y + 24 > BOTTOM) {
    doc.addPage();
    y = drawContinuationHeader(doc, `${name} · Split Plan`) + 2;
  }
  drawTableHeader();

  const rowHeight = 7.1;
  schedule.rows.forEach((row, index) => {
    if (y + rowHeight > BOTTOM) {
      doc.addPage();
      y = drawContinuationHeader(doc, `${name} · Split Plan`) + 2;
      drawTableHeader();
    }
    const isLast = index === schedule.rows.length - 1;
    if (isLast) {
      doc.setFillColor(...SOFT_BLUE);
      doc.rect(M, y, W, rowHeight, 'F');
      doc.setDrawColor(...ACCENT);
      doc.setLineWidth(0.35);
      doc.line(M, y, PAGE_WIDTH - M, y);
    } else if (index % 2 === 1) {
      doc.setFillColor(251, 251, 252);
      doc.rect(M, y, W, rowHeight, 'F');
    }
    const baseline = y + 4.65;
    doc.setFont('helvetica', isLast ? 'bold' : 'normal');
    doc.setFontSize(8.3);
    doc.setTextColor(...(isLast ? INK : MUTED));
    doc.text(String(row.index), edges[0], baseline, { align: 'right' });
    doc.setTextColor(...INK);
    doc.text(`${formatNumber(row.distance)} ${info.unit}`, edges[1], baseline, { align: 'right' });
    doc.text(formatSplitTime(row.timeCs), edges[2], baseline, { align: 'right' });
    doc.text(`${formatNumber(row.cumulativeDistance)} ${info.unit}`, edges[3], baseline, {
      align: 'right',
    });
    doc.text(formatSplitTime(row.cumulativeCs), edges[4], baseline, { align: 'right' });
    doc.text(formatSplitTime(row.pace100Cs), edges[5], baseline, { align: 'right' });

    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.2);
    doc.line(M, y + rowHeight, PAGE_WIDTH - M, y + rowHeight);
    y += rowHeight;
  });

  if (y + 12 > BOTTOM) {
    doc.addPage();
    y = drawContinuationHeader(doc, `${name} · Split Plan`) + 2;
  }
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(...MUTED);
  doc.text(
    `Final cumulative time ${formatSplitTime(schedule.rows[schedule.rows.length - 1].cumulativeCs)} matches the target finish time ${formatSplitTime(schedule.targetCs)}.`,
    M,
    y,
  );

  finalizeFooters(doc, `${name} · Split Plan · ${info.id} (${info.lengthLabel}) · Target ${formatSplitTime(schedule.targetCs)}`);
}

export async function downloadWorkoutPdf(data: WorkoutExportData): Promise<string> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const name = normalizeWorkoutName(data.name);
  doc.setProperties({
    title: `${name} — Workout Plan`,
    subject: 'Swim workout plan from SplitLab',
    author: 'SplitLab',
    creator: 'SplitLab',
  });
  drawBrand(doc, 'Workout Plan');
  buildWorkoutPdf(doc, data);
  const filename = `${slugify(name)}-workout.pdf`;
  doc.save(filename);
  return filename;
}

export async function downloadSplitsPdf(data: SplitExportData): Promise<string> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const name = normalizeWorkoutName(data.name);
  doc.setProperties({
    title: `${name} — Split Plan`,
    subject: 'Swim split plan from SplitLab',
    author: 'SplitLab',
    creator: 'SplitLab',
  });
  drawBrand(doc, 'Split Plan');
  buildSplitsPdf(doc, data);
  const filename = `${slugify(name)}-splits.pdf`;
  doc.save(filename);
  return filename;
}
