import type {
  IntensityId,
  PoolId,
  SectionId,
  StrokeId,
  SwimBlock,
} from '../types';
import { formatSmart, formatTimeCs } from './time';

export interface StrokeInfo {
  id: StrokeId;
  label: string;
  short: string;
}

export const STROKES: StrokeInfo[] = [
  { id: 'freestyle', label: 'Freestyle', short: 'Free' },
  { id: 'backstroke', label: 'Backstroke', short: 'Back' },
  { id: 'breaststroke', label: 'Breaststroke', short: 'Breast' },
  { id: 'butterfly', label: 'Butterfly', short: 'Fly' },
  { id: 'im', label: 'Individual Medley', short: 'IM' },
  { id: 'kick', label: 'Kick', short: 'Kick' },
  { id: 'pull', label: 'Pull', short: 'Pull' },
  { id: 'choice', label: 'Choice', short: 'Choice' },
];

export interface IntensityInfo {
  id: IntensityId;
  label: string;
  description: string;
}

export const INTENSITIES: IntensityInfo[] = [
  { id: 'easy', label: 'Easy', description: 'Conversational effort and technique.' },
  { id: 'aerobic', label: 'Aerobic', description: 'Steady, sustainable rhythm.' },
  { id: 'threshold', label: 'Threshold', description: 'Strong and controlled, just below race effort.' },
  { id: 'fast', label: 'Fast', description: 'Race-pace quality with good technique.' },
  { id: 'sprint', label: 'Sprint', description: 'Maximum speed with full recovery.' },
];

export interface SectionInfo {
  id: SectionId;
  label: string;
  emptyText: string;
}

export const SECTIONS: SectionInfo[] = [
  { id: 'warmup', label: 'Warm-Up', emptyText: 'Ease into the session with an easy set.' },
  { id: 'main', label: 'Main Set', emptyText: 'This is where the work happens. Add a set or start from a template.' },
  { id: 'cooldown', label: 'Cool-Down', emptyText: 'Finish with easy swimming to bring the heart rate down.' },
];

export const SECTION_ORDER: Record<SectionId, number> = {
  warmup: 0,
  main: 1,
  cooldown: 2,
};

export const BLOCK_LIMITS = {
  repsMin: 1,
  repsMax: 100,
  distanceMin: 25,
  distanceMax: 5000,
  paceMinCs: 500, // 0:05 per 100
  paceMaxCs: 180000, // 30:00 per 100
  stepMaxCs: 6000, // 60 s progression entry
  buildMaxCs: 6000,
  notesMax: 240,
} as const;

export function isStrokeId(value: unknown): value is StrokeId {
  return typeof value === 'string' && STROKES.some((stroke) => stroke.id === value);
}

export function isIntensityId(value: unknown): value is IntensityId {
  return typeof value === 'string' && INTENSITIES.some((item) => item.id === value);
}

export function isSectionId(value: unknown): value is SectionId {
  return value === 'warmup' || value === 'main' || value === 'cooldown';
}

export function strokeInfo(id: StrokeId): StrokeInfo {
  return STROKES.find((stroke) => stroke.id === id) ?? STROKES[0];
}

export function intensityInfo(id: IntensityId): IntensityInfo {
  return INTENSITIES.find((item) => item.id === id) ?? INTENSITIES[0];
}

export function sectionInfo(id: SectionId): SectionInfo {
  return SECTIONS.find((section) => section.id === id) ?? SECTIONS[1];
}

export function makeId(prefix = 'id'): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}_${crypto.randomUUID()}`;
    }
  } catch {
    // Fall through to the random id below.
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/** Keep section blocks in Warm-Up → Main Set → Cool-Down order, preserving order inside each section. */
export function canonicalizeBlocks(blocks: SwimBlock[]): SwimBlock[] {
  return blocks
    .map((block, index) => ({ block, index }))
    .sort(
      (a, b) =>
        SECTION_ORDER[a.block.section] - SECTION_ORDER[b.block.section] || a.index - b.index,
    )
    .map((entry) => entry.block);
}

export function normalizeWorkoutName(name: string): string {
  const trimmed = name.trim().replace(/\s+/g, ' ');
  return trimmed ? trimmed.slice(0, 60) : 'Untitled Workout';
}

/** Base swim target for repetition 1, in centiseconds. */
export function baseTargetCs(block: Pick<SwimBlock, 'paceCs' | 'distance'>): number {
  return Math.round((block.paceCs * block.distance) / 100);
}

/** Base rest for repetition 1. Invariant: send-off = target swim + rest. */
export function baseRestCs(block: Pick<SwimBlock, 'intervalCs' | 'paceCs' | 'distance'>): number {
  return Math.max(0, block.intervalCs - baseTargetCs(block));
}

/** Keep interval at or above the swim target after pace/distance edits. */
export function enforceBlock(block: SwimBlock): SwimBlock {
  const reps = clamp(Math.round(block.reps), BLOCK_LIMITS.repsMin, BLOCK_LIMITS.repsMax);
  const distance = Math.max(1, Math.round(block.distance));
  const paceCs = clamp(Math.round(block.paceCs), BLOCK_LIMITS.paceMinCs, BLOCK_LIMITS.paceMaxCs);
  const target = Math.round((paceCs * distance) / 100);
  const intervalCs = Math.max(target, Math.round(block.intervalCs));
  return {
    ...block,
    reps,
    distance,
    paceCs,
    intervalCs,
    notes: (block.notes ?? '').slice(0, BLOCK_LIMITS.notesMax),
    negativeSplit: {
      enabled: Boolean(block.negativeSplit?.enabled),
      segments: distance < 100 || block.negativeSplit?.segments !== 4 ? 2 : 4,
      buildCs: Math.max(0, Math.round(block.negativeSplit?.buildCs ?? 0)),
    },
    descending: {
      enabled: Boolean(block.descending?.enabled),
      stepCs: Math.max(0, Math.round(block.descending?.stepCs ?? 0)),
    },
    progressive: {
      enabled: Boolean(block.progressive?.enabled),
      stepCs: Math.max(0, Math.round(block.progressive?.stepCs ?? 0)),
    },
  };
}

export interface RepSchedule {
  rep: number;
  /** Target swim time for the full repetition. */
  targetCs: number;
  sendOffCs: number;
  restCs: number;
  /** Negative-split segments. Contains one entry (the full target) when negative split is off. */
  segmentsCs: number[];
}

export interface BlockSchedule {
  baseTargetCs: number;
  baseRestCs: number;
  reps: RepSchedule[];
  setDurationCs: number;
  minTargetCs: number;
  maxTargetCs: number;
  effectiveDescStepCs: number;
  /** Effective progressive pace drop per 100, per rep. May be fractional in centiseconds. */
  effectiveProgStepCs: number;
  descClamped: boolean;
  progClamped: boolean;
  buildClamped: boolean;
  effectiveBuildCs: number;
  negativeSegments: number;
}

/**
 * Split one repetition target into a linearly faster progression.
 * The second half of the segments is exactly `buildCs` faster than the first half,
 * and all segment times sum exactly to `targetCs`.
 */
export function negativeSplitSegments(
  targetCs: number,
  count: number,
  requestedBuildCs: number,
): { segmentsCs: number[]; effectiveBuildCs: number } {
  const safeTarget = Math.max(1, Math.round(targetCs));
  const n = count === 4 ? 4 : 2;
  const cap = Math.floor(safeTarget * 0.6);
  const build = Math.max(0, Math.min(Math.round(requestedBuildCs), cap));

  if (build === 0) {
    // Even segments, distributed so the sum is exact even when it does not divide cleanly.
    const segments: number[] = [];
    let previous = 0;
    for (let j = 0; j < n - 1; j += 1) {
      const idealCum = (safeTarget * (j + 1)) / n;
      const roundedCum = Math.round(idealCum);
      segments.push(roundedCum - previous);
      previous = roundedCum;
    }
    segments.push(safeTarget - previous);
    return { segmentsCs: segments, effectiveBuildCs: 0 };
  }

  const mean = safeTarget / n;
  const slope = (-4 * build) / (n * n);
  const roundedCumulatives = [0];
  let running = 0;
  for (let j = 0; j < n - 1; j += 1) {
    const index = j + 1;
    const ideal = mean + slope * (index - (n + 1) / 2);
    running += ideal;
    roundedCumulatives.push(Math.round(running));
  }
  roundedCumulatives.push(safeTarget);

  const segments: number[] = [];
  for (let j = 0; j < n; j += 1) {
    segments.push(roundedCumulatives[j + 1] - roundedCumulatives[j]);
  }

  // Rounding cumulative ideal times can make a later segment 0.01 s longer when the
  // requested build is tiny. Move single centiseconds backwards until no segment is
  // longer than the segment before it; this keeps the sum exact and all values positive.
  for (let pass = 0; pass < n; pass += 1) {
    let changed = false;
    for (let j = 0; j < n - 1; j += 1) {
      if (segments[j] < segments[j + 1]) {
        const move = Math.ceil((segments[j + 1] - segments[j]) / 2);
        segments[j] += move;
        segments[j + 1] -= move;
        changed = true;
      }
    }
    if (!changed) break;
  }

  // Defensive guard: a valid build (≤ 60% of target) always leaves positive segments,
  // but never emit a zero or negative split.
  if (segments.some((segment) => segment < 1)) {
    const fallback = negativeSplitSegments(safeTarget, n, 0);
    return { segmentsCs: fallback.segmentsCs, effectiveBuildCs: 0 };
  }
  return { segmentsCs: segments, effectiveBuildCs: build };
}

/**
 * Build the per-rep schedule for a block.
 *
 * - Descending intervals: send-off and target both drop by the step each rep, holding rest.
 * - Progressive pace: target pace gets faster each rep while send-off stays the same, so rest grows.
 * - Both together: target drops by the descending step plus the pace drop; rest grows by the pace drop.
 * - Steps are scaled down together when needed so every rep keeps at least 25% of its base target.
 * - Negative split subdivides each repetition and preserves its exact target time.
 */
export function scheduleBlock(block: SwimBlock): BlockSchedule {
  const reps = clamp(Math.round(block.reps), 1, 100);
  const distance = Math.max(1, block.distance);
  const baseTarget = baseTargetCs(block);
  const interval = Math.max(block.intervalCs, baseTarget);
  const baseRest = interval - baseTarget;

  const rawDesc = block.descending.enabled ? Math.max(0, Math.round(block.descending.stepCs)) : 0;
  const rawProgPace = block.progressive.enabled
    ? Math.max(0, Math.round(block.progressive.stepCs))
    : 0;
  const rawProgPerRep = (rawProgPace * distance) / 100;

  const minAllowedTarget = Math.ceil(baseTarget * 0.25);
  const maxTotalDropPerRep =
    reps > 1 ? Math.max(0, (baseTarget - minAllowedTarget) / (reps - 1)) : 0;

  const rawTotalPerRep = rawDesc + rawProgPerRep;
  const scale = rawTotalPerRep > 0 ? Math.min(1, maxTotalDropPerRep / rawTotalPerRep) : 1;

  const effectiveDesc = reps > 1 ? Math.floor(rawDesc * scale) : 0;
  const effectiveProgPerRep = reps > 1 ? rawProgPerRep * scale : 0;
  const effectiveProgPace = distance > 0 ? (effectiveProgPerRep * 100) / distance : 0;

  const negativeOn = Boolean(block.negativeSplit.enabled);
  const segmentCount = distance < 100 || block.negativeSplit.segments !== 4 ? 2 : 4;
  const requestedBuild = Math.max(0, Math.round(block.negativeSplit.buildCs));

  const repSchedules: RepSchedule[] = [];
  for (let i = 0; i < reps; i += 1) {
    const target =
      i === 0 ? baseTarget : Math.floor(baseTarget - i * (effectiveDesc + effectiveProgPerRep));
    const sendOff = i === 0 ? interval : interval - i * effectiveDesc;
    const safeTarget = Math.max(1, target);
    const rest = Math.max(0, sendOff - safeTarget);
    let segments: number[];
    if (negativeOn) {
      segments = negativeSplitSegments(safeTarget, segmentCount, requestedBuild).segmentsCs;
    } else {
      segments = [safeTarget];
    }
    repSchedules.push({
      rep: i + 1,
      targetCs: safeTarget,
      sendOffCs: sendOff,
      restCs: rest,
      segmentsCs: segments,
    });
  }

  const targets = repSchedules.map((rep) => rep.targetCs);
  const minTarget = Math.min(...targets);
  const maxTarget = Math.max(...targets);
  const buildCap = Math.floor(minTarget * 0.6);
  const effectiveBuild = negativeOn ? Math.min(requestedBuild, buildCap) : 0;
  const buildClamped = negativeOn && requestedBuild > buildCap;

  const descClamped = block.descending.enabled && rawDesc > 0 && effectiveDesc < rawDesc;
  const progClamped =
    block.progressive.enabled &&
    rawProgPace > 0 &&
    effectiveProgPace < rawProgPace - 1e-6;

  return {
    baseTargetCs: baseTarget,
    baseRestCs: baseRest,
    reps: repSchedules,
    setDurationCs: repSchedules.reduce((sum, rep) => sum + rep.sendOffCs, 0),
    minTargetCs: minTarget,
    maxTargetCs: maxTarget,
    effectiveDescStepCs: effectiveDesc,
    effectiveProgStepCs: effectiveProgPace,
    descClamped,
    progClamped,
    buildClamped,
    effectiveBuildCs: effectiveBuild,
    negativeSegments: negativeOn ? segmentCount : 1,
  };
}

export interface SectionSummary {
  sets: number;
  reps: number;
  distance: number;
  durationCs: number;
}

export interface WorkoutSummary {
  distance: number;
  reps: number;
  setCount: number;
  durationCs: number;
  sections: Record<SectionId, SectionSummary>;
  schedules: Record<string, BlockSchedule>;
}

export function summarizeWorkout(blocks: SwimBlock[]): WorkoutSummary {
  const sections: Record<SectionId, SectionSummary> = {
    warmup: { sets: 0, reps: 0, distance: 0, durationCs: 0 },
    main: { sets: 0, reps: 0, distance: 0, durationCs: 0 },
    cooldown: { sets: 0, reps: 0, distance: 0, durationCs: 0 },
  };
  const schedules: Record<string, BlockSchedule> = {};
  let distance = 0;
  let reps = 0;
  let durationCs = 0;

  for (const block of blocks) {
    const schedule = scheduleBlock(block);
    schedules[block.id] = schedule;
    const blockDistance = block.reps * block.distance;
    distance += blockDistance;
    reps += block.reps;
    durationCs += schedule.setDurationCs;
    const section = sections[block.section];
    section.sets += 1;
    section.reps += block.reps;
    section.distance += blockDistance;
    section.durationCs += schedule.setDurationCs;
  }

  return { distance, reps, setCount: blocks.length, durationCs, sections, schedules };
}

export function workoutSnapshot(
  name: string,
  pool: PoolId,
  blocks: SwimBlock[],
): string {
  return JSON.stringify({
    name: normalizeWorkoutName(name),
    pool,
    blocks: canonicalizeBlocks(blocks),
  });
}

/** Same as workoutSnapshot but ignores block ids, so an untouched starter can be recognised. */
export function workoutContentSnapshot(
  name: string,
  pool: PoolId,
  blocks: SwimBlock[],
): string {
  return JSON.stringify({
    name: normalizeWorkoutName(name),
    pool,
    blocks: canonicalizeBlocks(blocks).map((block) => ({
      section: block.section,
      reps: block.reps,
      distance: block.distance,
      stroke: block.stroke,
      intensity: block.intensity,
      intervalCs: block.intervalCs,
      paceCs: block.paceCs,
      notes: block.notes,
      negativeSplit: block.negativeSplit,
      descending: block.descending,
      progressive: block.progressive,
    })),
  });
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

/** Full per-rep schedule line for CSV, PDF and print detail. */
export function formatRepScheduleLine(schedule: BlockSchedule): string {
  const hasSegments = schedule.reps.some((rep) => rep.segmentsCs.length > 1);
  return schedule.reps
    .map((rep) => {
      const segments = hasSegments
        ? ` (${rep.segmentsCs.map((cs) => formatSmart(cs)).join(' + ')})`
        : '';
      return `#${rep.rep} ${formatSmart(rep.targetCs)}${segments} @ ${formatSmart(rep.sendOffCs)} (rest ${formatSmart(rep.restCs)})`;
    })
    .join(' · ');
}

/** Short note used in the live preview for enabled strategies. */
export function blockStrategyNotes(block: SwimBlock, schedule: BlockSchedule): string[] {
  const notes: string[] = [];
  if (block.negativeSplit.enabled) {
    notes.push(`Neg. split · ${schedule.negativeSegments} segments · ${formatSmart(schedule.effectiveBuildCs)} build`);
  }
  if (block.descending.enabled) {
    notes.push(`Descending · −${formatSmart(schedule.effectiveDescStepCs)} / rep`);
  }
  if (block.progressive.enabled) {
    notes.push(
      `Progressive · −${formatTimeCs(Math.round(schedule.effectiveProgStepCs), { precision: 'auto', minutes: 'trim' })} /100 per rep`,
    );
  }
  return notes;
}
