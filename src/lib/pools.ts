import type { PoolId } from '../types';

export interface PoolInfo {
  id: PoolId;
  name: string;
  unit: 'yd' | 'm';
  unitName: 'yards' | 'meters';
  /** Length of one pool length in the pool's unit. */
  length: number;
  lengthLabel: string;
  /** Meters represented by one unit (yard = 0.9144 m). */
  metersPerUnit: number;
}

export const POOLS: Record<PoolId, PoolInfo> = {
  SCY: {
    id: 'SCY',
    name: 'Short Course Yards',
    unit: 'yd',
    unitName: 'yards',
    length: 25,
    lengthLabel: '25 yd',
    metersPerUnit: 0.9144,
  },
  SCM: {
    id: 'SCM',
    name: 'Short Course Meters',
    unit: 'm',
    unitName: 'meters',
    length: 25,
    lengthLabel: '25 m',
    metersPerUnit: 1,
  },
  LCM: {
    id: 'LCM',
    name: 'Long Course Meters',
    unit: 'm',
    unitName: 'meters',
    length: 50,
    lengthLabel: '50 m',
    metersPerUnit: 1,
  },
};

export const POOL_IDS: PoolId[] = ['SCY', 'SCM', 'LCM'];

export function isPoolId(value: unknown): value is PoolId {
  return value === 'SCY' || value === 'SCM' || value === 'LCM';
}

/** Round any distance to a valid whole number of pool lengths (never below one length). */
export function snapDistanceToPool(distance: number, pool: PoolId): number {
  const length = POOLS[pool].length;
  if (!Number.isFinite(distance) || distance <= 0) return length;
  return Math.max(length, Math.round(distance / length) * length);
}

/**
 * Convert a distance when the pool format changes.
 * The result is always a whole number of lengths in the new pool, so yards and
 * meters are never mixed silently.
 */
export function convertDistance(distance: number, from: PoolId, to: PoolId): number {
  if (from === to) return distance;
  const meters = distance * POOLS[from].metersPerUnit;
  const raw = meters / POOLS[to].metersPerUnit;
  return snapDistanceToPool(raw, to);
}

/** Quick-pick distances. 25 is not a valid single length in a 50 m pool. */
export function distancePresets(pool: PoolId): number[] {
  const all = [25, 50, 100, 200, 400, 500, 800, 1000, 1500, 1650];
  return all.filter((d) => d % POOLS[pool].length === 0);
}

/** Split intervals that fit the pool length. */
export function splitIntervalsFor(pool: PoolId): Array<25 | 50 | 100> {
  const length = POOLS[pool].length;
  return ([25, 50, 100] as Array<25 | 50 | 100>).filter((value) => value % length === 0);
}
