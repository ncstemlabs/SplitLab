import type {
  IntensityId,
  PoolId,
  Preferences,
  SavedWorkout,
  SectionId,
  SendOffFormat,
  StrokeId,
  SwimBlock,
} from '../types';
import { isPoolId, POOLS } from './pools';
import {
  BLOCK_LIMITS,
  canonicalizeBlocks,
  clamp,
  enforceBlock,
  isIntensityId,
  isSectionId,
  isStrokeId,
  makeId,
  normalizeWorkoutName,
} from './swim';
import { MAX_TIME_CS } from './time';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function nonNegativeInt(value: unknown, fallback: number): number {
  return Math.max(0, Math.round(finiteNumber(value, fallback)));
}

/** Validate and repair one block loaded from storage. Returns null if it cannot be a valid set. */
export function sanitizeBlock(raw: unknown, pool: PoolId, fallbackSection: SectionId = 'main'): SwimBlock | null {
  if (!isRecord(raw)) return null;
  const section: SectionId = isSectionId(raw.section) ? raw.section : fallbackSection;
  const info = POOLS[pool];
  const rawDistance = finiteNumber(raw.distance, NaN);
  if (!Number.isFinite(rawDistance)) return null;
  const distance = clamp(
    Math.max(info.length, Math.round(rawDistance / info.length) * info.length),
    BLOCK_LIMITS.distanceMin,
    BLOCK_LIMITS.distanceMax,
  );
  if (distance % info.length !== 0) return null;

  const reps = clamp(
    Math.round(finiteNumber(raw.reps, NaN)),
    BLOCK_LIMITS.repsMin,
    BLOCK_LIMITS.repsMax,
  );
  if (!Number.isFinite(reps)) return null;

  const stroke: StrokeId = isStrokeId(raw.stroke) ? raw.stroke : 'freestyle';
  const intensity: IntensityId = isIntensityId(raw.intensity) ? raw.intensity : 'aerobic';
  const paceCs = clamp(
    Math.round(finiteNumber(raw.paceCs, NaN)),
    BLOCK_LIMITS.paceMinCs,
    BLOCK_LIMITS.paceMaxCs,
  );
  if (!Number.isFinite(paceCs)) return null;
  const targetCs = Math.round((paceCs * distance) / 100);
  const rawInterval = Math.round(finiteNumber(raw.intervalCs, targetCs));
  const intervalCs = clamp(Math.max(targetCs, rawInterval), targetCs, MAX_TIME_CS);

  const negative = isRecord(raw.negativeSplit) ? raw.negativeSplit : {};
  const descending = isRecord(raw.descending) ? raw.descending : {};
  const progressive = isRecord(raw.progressive) ? raw.progressive : {};

  const block: SwimBlock = {
    id: typeof raw.id === 'string' && raw.id ? raw.id : makeId('set'),
    section,
    reps,
    distance,
    stroke,
    intensity,
    intervalCs,
    paceCs,
    notes: typeof raw.notes === 'string' ? raw.notes.slice(0, BLOCK_LIMITS.notesMax) : '',
    negativeSplit: {
      enabled: Boolean(negative.enabled),
      segments: distance >= 100 && negative.segments === 4 ? 4 : 2,
      buildCs: clamp(nonNegativeInt(negative.buildCs, 200), 0, BLOCK_LIMITS.buildMaxCs),
    },
    descending: {
      enabled: Boolean(descending.enabled),
      stepCs: clamp(nonNegativeInt(descending.stepCs, 500), 0, BLOCK_LIMITS.stepMaxCs),
    },
    progressive: {
      enabled: Boolean(progressive.enabled),
      stepCs: clamp(nonNegativeInt(progressive.stepCs, 200), 0, BLOCK_LIMITS.stepMaxCs),
    },
  };
  return enforceBlock(block);
}

/** Deduplicate block ids so React keys and schedule records are always unique. */
function withUniqueIds(blocks: SwimBlock[]): SwimBlock[] {
  const seen = new Set<string>();
  return blocks.map((block) => {
    if (seen.has(block.id)) return { ...block, id: makeId('set') };
    seen.add(block.id);
    return block;
  });
}

export function sanitizeBlocks(raw: unknown, pool: PoolId): SwimBlock[] {
  if (!Array.isArray(raw)) return [];
  const blocks: SwimBlock[] = [];
  let lastSection: SectionId = 'warmup';
  for (const item of raw) {
    if (isRecord(item) && isSectionId(item.section)) lastSection = item.section;
    const block = sanitizeBlock(item, pool, lastSection);
    if (block) blocks.push(block);
  }
  return withUniqueIds(canonicalizeBlocks(blocks));
}

export function sanitizePreferences(raw: unknown): Preferences {
  if (!isRecord(raw)) return {};
  const prefs: Preferences = {};
  if (raw.theme === 'light' || raw.theme === 'dark' || raw.theme === null) prefs.theme = raw.theme;
  if (isPoolId(raw.pool)) prefs.pool = raw.pool;
  if (raw.sendOffFormat === 'mm:ss' || raw.sendOffFormat === 'm:ss') {
    prefs.sendOffFormat = raw.sendOffFormat as SendOffFormat;
  }
  return prefs;
}

export function sanitizeWorkouts(raw: unknown): SavedWorkout[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const workouts: SavedWorkout[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    if (!isPoolId(item.pool)) continue;
    let id = typeof item.id === 'string' && item.id ? item.id : makeId('workout');
    if (seen.has(id)) id = makeId('workout');
    seen.add(id);
    const blocks = sanitizeBlocks(item.blocks, item.pool);
    const now = Date.now();
    workouts.push({
      id,
      name: normalizeWorkoutName(typeof item.name === 'string' ? item.name : 'Untitled Workout'),
      pool: item.pool,
      blocks,
      createdAt: nonNegativeInt(item.createdAt, now) || now,
      updatedAt: nonNegativeInt(item.updatedAt, now) || now,
    });
  }
  return workouts.sort((a, b) => b.updatedAt - a.updatedAt);
}

export interface DraftData {
  name: string;
  pool: PoolId;
  blocks: SwimBlock[];
  currentSavedId: string | null;
  exists: boolean;
}

export function sanitizeDraft(raw: unknown, fallbackPool: PoolId): DraftData {
  if (!isRecord(raw) || !isPoolId(raw.pool)) {
    return {
      name: '',
      pool: fallbackPool,
      blocks: [],
      currentSavedId: null,
      exists: false,
    };
  }
  return {
    name: typeof raw.name === 'string' ? raw.name.slice(0, 60) : '',
    pool: raw.pool,
    blocks: sanitizeBlocks(raw.blocks, raw.pool),
    currentSavedId: typeof raw.currentSavedId === 'string' ? raw.currentSavedId : null,
    exists: true,
  };
}
