export type PoolId = 'SCY' | 'SCM' | 'LCM';
export type StrokeId =
  | 'freestyle'
  | 'backstroke'
  | 'breaststroke'
  | 'butterfly'
  | 'im'
  | 'kick'
  | 'pull'
  | 'choice';
export type IntensityId = 'easy' | 'aerobic' | 'threshold' | 'fast' | 'sprint';
export type SectionId = 'warmup' | 'main' | 'cooldown';
export type TabId = 'builder' | 'pace' | 'splits' | 'saved';
export type ThemePref = 'light' | 'dark' | null;
export type SendOffFormat = 'mm:ss' | 'm:ss';
export type SplitInterval = 25 | 50 | 100;
export type SplitStrategy = 'even' | 'negative' | 'positive' | 'custom';

export interface NegativeSplitConfig {
  enabled: boolean;
  segments: 2 | 4;
  /** Total time the second half should be faster than the first half, in centiseconds. */
  buildCs: number;
}

export interface DescendingConfig {
  enabled: boolean;
  /** Send-off and target drop per repetition, in centiseconds. */
  stepCs: number;
}

export interface ProgressiveConfig {
  enabled: boolean;
  /** Target pace gets faster by this many centiseconds per 100, per repetition. */
  stepCs: number;
}

export interface SwimBlock {
  id: string;
  section: SectionId;
  reps: number;
  /** Distance per repetition, in the active pool's unit. */
  distance: number;
  stroke: StrokeId;
  intensity: IntensityId;
  /** Send-off / interval time for repetition 1, in centiseconds. */
  intervalCs: number;
  /** Target pace per 100, in centiseconds. */
  paceCs: number;
  notes: string;
  negativeSplit: NegativeSplitConfig;
  descending: DescendingConfig;
  progressive: ProgressiveConfig;
}

export interface SavedWorkout {
  id: string;
  name: string;
  pool: PoolId;
  blocks: SwimBlock[];
  createdAt: number;
  updatedAt: number;
}

export interface Preferences {
  theme?: 'light' | 'dark' | null;
  pool?: PoolId;
  sendOffFormat?: SendOffFormat;
}
