import type { PoolId, SplitInterval, SplitStrategy } from '../types';
import { POOLS } from './pools';
import { formatSplitTime, MAX_TIME_CS, CS_PER_HOUR } from './time';

/** A split pace must stay between 0:10 and 30:00 per 100. */
export const MIN_SPLIT_PACE_CS = 1000;
export const MAX_SPLIT_PACE_CS = 180000;
/** Every editable split must be at least one second long. */
export const MIN_SPLIT_CS = 100;
export const MAX_SPLIT_SEGMENTS = 200;
export const MAX_SPLIT_DISTANCE = 20000;

export interface SplitRequest {
  pool: PoolId;
  totalDistance: number;
  targetCs: number;
  splitInterval: SplitInterval;
  strategy: SplitStrategy;
  /** Requested pace change per split, in centiseconds per 100, per split. */
  stepCs: number;
  customKey?: string | null;
  customTimesCs?: number[] | null;
}

export interface SplitRow {
  /** 1-based split number. */
  index: number;
  distance: number;
  timeCs: number;
  cumulativeDistance: number;
  cumulativeCs: number;
  /** Actual pace for this split, rounded to the nearest centisecond per 100. */
  pace100Cs: number;
}

export interface SplitSuccess {
  ok: true;
  error: null;
  pool: PoolId;
  totalDistance: number;
  targetCs: number;
  splitInterval: SplitInterval;
  strategy: SplitStrategy;
  segments: number;
  rows: SplitRow[];
  avgPace100Cs: number;
  effectiveStepCs: number;
  stepClamped: boolean;
  key: string;
  usingCustom: boolean;
  firstTimeCs: number;
  lastTimeCs: number;
  fastestTimeCs: number;
  slowestTimeCs: number;
}

export interface SplitFailure {
  ok: false;
  error: string;
  key: string;
}

export type SplitResult = SplitSuccess | SplitFailure;

export interface CustomBounds {
  minCs: number;
  maxCs: number;
}

export function splitBaseKey(
  pool: PoolId,
  totalDistance: number,
  targetCs: number,
  splitInterval: number,
): string {
  return `${pool}:${totalDistance}:${targetCs}:${splitInterval}`;
}

export function isSplitInterval(value: number): value is SplitInterval {
  return value === 25 || value === 50 || value === 100;
}

export function strategyLabel(strategy: SplitStrategy): string {
  switch (strategy) {
    case 'even':
      return 'Even splits';
    case 'negative':
      return 'Negative splits';
    case 'positive':
      return 'Positive splits';
    case 'custom':
      return 'Custom pace progression';
  }
}

/**
 * Generate an exact split schedule.
 *
 * All math is done in integer centiseconds for durations. Segment durations are
 * derived by rounding cumulative ideal times, so their sum (and the final
 * cumulative time) is always exactly the target time.
 */
export function generateSplits(request: SplitRequest): SplitResult {
  const { pool, totalDistance, targetCs, splitInterval, strategy, stepCs } = request;
  const info = POOLS[pool];
  const key = splitBaseKey(pool, totalDistance, targetCs, splitInterval);

  const fail = (error: string): SplitFailure => ({ ok: false, error, key });

  if (!Number.isFinite(totalDistance) || !Number.isInteger(totalDistance) || totalDistance <= 0) {
    return fail(`Enter a total distance in ${info.unit}.`);
  }
  if (totalDistance > MAX_SPLIT_DISTANCE) {
    return fail(`Total distance must be ${MAX_SPLIT_DISTANCE.toLocaleString('en-US')} ${info.unit} or less.`);
  }
  if (totalDistance % info.length !== 0) {
    return fail(`Distance must be a multiple of ${info.length} ${info.unit} for ${pool}.`);
  }
  if (!Number.isFinite(targetCs) || targetCs <= 0) {
    return fail('Enter a target finish time above 0:00.00.');
  }
  if (!isSplitInterval(splitInterval) || splitInterval % info.length !== 0) {
    return fail(
      `Choose a split interval of ${
        info.length === 50 ? '50 or 100' : '25, 50 or 100'
      } ${info.unit} for ${pool}.`,
    );
  }

  const segments = Math.ceil(totalDistance / splitInterval);
  if (segments > MAX_SPLIT_SEGMENTS) {
    return fail(`That creates ${segments} splits. The limit is ${MAX_SPLIT_SEGMENTS}. Choose a larger split interval.`);
  }

  const avgP100 = (targetCs * 100) / totalDistance;
  if (avgP100 < MIN_SPLIT_PACE_CS) {
    const minTimeCs = Math.ceil((MIN_SPLIT_PACE_CS * totalDistance) / 100);
    return fail(
      `That finish time is too fast for ${totalDistance} ${info.unit}. The minimum time at 0:10.00 per 100 is ${formatSplitTime(minTimeCs)}.`,
    );
  }
  if (avgP100 > MAX_SPLIT_PACE_CS) {
    const maxByPace = Math.floor((MAX_SPLIT_PACE_CS * totalDistance) / 100);
    const maxTimeCs = Math.min(maxByPace, Math.floor(MAX_TIME_CS / CS_PER_HOUR) * CS_PER_HOUR - 100);
    return fail(
      `That finish time is too slow for ${totalDistance} ${info.unit}. The maximum time at 30:00.00 per 100 is ${formatSplitTime(maxTimeCs)}.`,
    );
  }

  const distances: number[] = [];
  for (let i = 0; i < segments - 1; i += 1) distances.push(splitInterval);
  distances.push(totalDistance - splitInterval * (segments - 1));

  const weightedCenter =
    distances.reduce((sum, distance, index) => sum + index * distance, 0) / totalDistance;
  const pacePerUnit = targetCs / totalDistance;

  let direction = 0;
  if (strategy === 'negative') direction = -1;
  else if (strategy === 'positive') direction = 1;

  let effectiveStepCs = 0;
  let stepClamped = false;

  if (direction !== 0 && segments > 1) {
    const requested = Math.max(0, Math.round(stepCs));
    let maxStep = Number.POSITIVE_INFINITY;
    for (let i = 0; i < segments; i += 1) {
      const coefficient = direction * (i - weightedCenter);
      if (coefficient > 1e-9) {
        maxStep = Math.min(maxStep, (MAX_SPLIT_PACE_CS - avgP100) / coefficient);
      } else if (coefficient < -1e-9) {
        maxStep = Math.min(maxStep, (avgP100 - MIN_SPLIT_PACE_CS) / -coefficient);
      }
    }
    if (!Number.isFinite(maxStep)) maxStep = 0;
    const maxAllowed = Math.max(0, Math.floor(maxStep + 1e-9));
    effectiveStepCs = Math.min(requested, maxAllowed);
    stepClamped = effectiveStepCs < requested;
  }

  // Ideal durations in centiseconds. Their sum is exactly targetCs by construction
  // of the distance-weighted center.
  const signedStepPerUnit = (direction * effectiveStepCs) / 100;
  const idealDurations: number[] = [];
  for (let i = 0; i < segments; i += 1) {
    const segmentPace = pacePerUnit + signedStepPerUnit * (i - weightedCenter);
    idealDurations.push(segmentPace * distances[i]);
  }

  const cumulative: number[] = [0];
  let running = 0;
  for (let i = 0; i < segments - 1; i += 1) {
    running += idealDurations[i];
    cumulative.push(Math.round(running));
  }
  cumulative.push(targetCs);

  let times: number[] = [];
  for (let i = 0; i < segments; i += 1) {
    times.push(cumulative[i + 1] - cumulative[i]);
  }

  let usingCustom = false;
  if (
    strategy === 'custom' &&
    segments > 1 &&
    request.customKey === key &&
    request.customTimesCs &&
    request.customTimesCs.length === segments
  ) {
    const editable = request.customTimesCs.slice(0, segments - 1);
    const validEntries = editable.every((value, index) => {
      const bounds = splitTimeBoundsCs(distances[index]);
      return Number.isSafeInteger(value) && value >= bounds.minCs && value <= bounds.maxCs;
    });
    if (validEntries) {
      const sum = editable.reduce((total, value) => total + value, 0);
      const residual = targetCs - sum;
      const residualBounds = splitTimeBoundsCs(distances[segments - 1]);
      if (residual >= residualBounds.minCs && residual <= residualBounds.maxCs) {
        times = [...editable, residual];
        usingCustom = true;
      }
    }
  }

  const rows: SplitRow[] = [];
  let cumulativeDistance = 0;
  let cumulativeCs = 0;
  for (let i = 0; i < segments; i += 1) {
    cumulativeDistance += distances[i];
    cumulativeCs += times[i];
    rows.push({
      index: i + 1,
      distance: distances[i],
      timeCs: times[i],
      cumulativeDistance,
      cumulativeCs,
      pace100Cs: Math.round((times[i] * 100) / distances[i]),
    });
  }

  return {
    ok: true,
    error: null,
    pool,
    totalDistance,
    targetCs,
    splitInterval,
    strategy,
    segments,
    rows,
    avgPace100Cs: Math.round(avgP100),
    effectiveStepCs,
    stepClamped,
    key,
    usingCustom,
    firstTimeCs: rows[0].timeCs,
    lastTimeCs: rows[rows.length - 1].timeCs,
    fastestTimeCs: Math.min(...rows.map((row) => row.timeCs)),
    slowestTimeCs: Math.max(...rows.map((row) => row.timeCs)),
  };
}

/**
 * Valid time range for one split so its pace stays inside the 0:10–30:00 per
 * 100 envelope. Bounds are inclusive and rounded inward.
 */
export function splitTimeBoundsCs(distance: number): CustomBounds {
  return {
    minCs: Math.max(MIN_SPLIT_CS, Math.ceil((MIN_SPLIT_PACE_CS * distance) / 100)),
    maxCs: Math.floor((MAX_SPLIT_PACE_CS * distance) / 100),
  };
}

/**
 * Valid range for an editable custom split. The value must keep its own pace
 * inside the pace envelope and leave the locked final split inside it too.
 */
export function customRowBoundsCs(
  targetCs: number,
  rows: SplitRow[],
  index: number,
): CustomBounds {
  if (index < 0 || index >= rows.length - 1) return { minCs: 0, maxCs: 0 };
  let others = 0;
  for (let i = 0; i < rows.length - 1; i += 1) {
    if (i !== index) others += rows[i].timeCs;
  }
  const own = splitTimeBoundsCs(rows[index].distance);
  const last = splitTimeBoundsCs(rows[rows.length - 1].distance);
  return {
    minCs: Math.max(own.minCs, targetCs - others - last.maxCs),
    maxCs: Math.min(own.maxCs, targetCs - others - last.minCs),
  };
}
