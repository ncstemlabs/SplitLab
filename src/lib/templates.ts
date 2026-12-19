import type { IntensityId, SectionId, StrokeId, SwimBlock } from '../types';
import { enforceBlock, makeId } from './swim';

export interface BlockInput {
  reps: number;
  distance: number;
  stroke: StrokeId;
  intensity: IntensityId;
  /** Target pace per 100, in whole/decimal seconds. */
  paceSec: number;
  /** Rest after each repetition, in whole/decimal seconds. */
  restSec: number;
  notes?: string;
  negativeSplit?: { enabled?: boolean; segments?: 2 | 4; buildSec?: number };
  descending?: { enabled?: boolean; stepSec?: number };
  progressive?: { enabled?: boolean; stepSec?: number };
}

/**
 * Create a valid block from human-friendly inputs.
 * Target time is pace × distance, and send-off is target + rest, so presets can
 * never produce an inconsistent set.
 */
export function createBlock(section: SectionId, input: BlockInput): SwimBlock {
  const paceCs = Math.round(input.paceSec * 100);
  const targetCs = Math.round((paceCs * input.distance) / 100);
  const intervalCs = targetCs + Math.round(input.restSec * 100);
  const block: SwimBlock = {
    id: makeId('set'),
    section,
    reps: input.reps,
    distance: input.distance,
    stroke: input.stroke,
    intensity: input.intensity,
    intervalCs,
    paceCs,
    notes: input.notes ?? '',
    negativeSplit: {
      enabled: Boolean(input.negativeSplit?.enabled),
      segments: input.negativeSplit?.segments === 4 ? 4 : 2,
      buildCs: Math.round((input.negativeSplit?.buildSec ?? 2) * 100),
    },
    descending: {
      enabled: Boolean(input.descending?.enabled),
      stepCs: Math.round((input.descending?.stepSec ?? 5) * 100),
    },
    progressive: {
      enabled: Boolean(input.progressive?.enabled),
      stepCs: Math.round((input.progressive?.stepSec ?? 2) * 100),
    },
  };
  return enforceBlock(block);
}

export const DEFAULT_WORKOUT_NAME = 'Threshold & Speed';
export const BLANK_WORKOUT_NAME = 'Untitled Workout';

export function starterBlocks(): SwimBlock[] {
  return [
    createBlock('warmup', {
      reps: 4,
      distance: 100,
      stroke: 'choice',
      intensity: 'easy',
      paceSec: 105,
      restSec: 20,
      notes: 'Easy choice stroke. Long lines, steady breathing.',
    }),
    createBlock('main', {
      reps: 6,
      distance: 100,
      stroke: 'freestyle',
      intensity: 'aerobic',
      paceSec: 95,
      restSec: 15,
      notes: 'Hold a steady rhythm. Breathe every 3 strokes.',
    }),
    createBlock('main', {
      reps: 8,
      distance: 50,
      stroke: 'freestyle',
      intensity: 'fast',
      paceSec: 80,
      restSec: 15,
      notes: 'Fast but relaxed. The second 25 is faster than the first.',
      negativeSplit: { enabled: true, segments: 2, buildSec: 2 },
    }),
    createBlock('main', {
      reps: 4,
      distance: 100,
      stroke: 'freestyle',
      intensity: 'threshold',
      paceSec: 85,
      restSec: 15,
      notes: 'Threshold effort. Stay strong through the back half.',
    }),
    createBlock('cooldown', {
      reps: 4,
      distance: 100,
      stroke: 'choice',
      intensity: 'easy',
      paceSec: 110,
      restSec: 15,
      notes: 'Easy choice. Let your heart rate come down.',
    }),
  ];
}

export interface TemplateDef {
  id: 'warmup' | 'aerobic' | 'threshold' | 'sprint' | 'cooldown';
  title: string;
  summary: string;
  section: SectionId;
  build: () => SwimBlock[];
}

export const TEMPLATES: TemplateDef[] = [
  {
    id: 'warmup',
    title: 'Warm-Up',
    summary: 'Easy choice swimming and kick to open the session.',
    section: 'warmup',
    build: () => [
      createBlock('warmup', {
        reps: 4,
        distance: 100,
        stroke: 'choice',
        intensity: 'easy',
        paceSec: 105,
        restSec: 20,
        notes: 'Easy choice stroke. Long lines, steady breathing.',
      }),
      createBlock('warmup', {
        reps: 4,
        distance: 50,
        stroke: 'kick',
        intensity: 'easy',
        paceSec: 68,
        restSec: 26,
        notes: 'Relaxed kick with a board. Keep the ankles loose.',
      }),
    ],
  },
  {
    id: 'aerobic',
    title: 'Aerobic Set',
    summary: 'Steady 100s that build an aerobic base.',
    section: 'main',
    build: () => [
      createBlock('main', {
        reps: 6,
        distance: 100,
        stroke: 'freestyle',
        intensity: 'aerobic',
        paceSec: 95,
        restSec: 15,
        notes: 'Hold a steady rhythm. Breathe every 3 strokes.',
      }),
    ],
  },
  {
    id: 'threshold',
    title: 'Threshold Set',
    summary: 'Strong, controlled 100s just below race effort.',
    section: 'main',
    build: () => [
      createBlock('main', {
        reps: 8,
        distance: 100,
        stroke: 'freestyle',
        intensity: 'threshold',
        paceSec: 85,
        restSec: 15,
        notes: 'Strong and controlled. Keep turns tight.',
      }),
    ],
  },
  {
    id: 'sprint',
    title: 'Sprint Set',
    summary: 'Short, fast 50s with full recovery.',
    section: 'main',
    build: () => [
      createBlock('main', {
        reps: 8,
        distance: 50,
        stroke: 'freestyle',
        intensity: 'sprint',
        paceSec: 64,
        restSec: 28,
        notes: 'Max speed with full recovery. Quality over quantity.',
      }),
    ],
  },
  {
    id: 'cooldown',
    title: 'Cool-Down',
    summary: 'Easy choice swimming to finish the session.',
    section: 'cooldown',
    build: () => [
      createBlock('cooldown', {
        reps: 4,
        distance: 50,
        stroke: 'choice',
        intensity: 'easy',
        paceSec: 64,
        restSec: 38,
        notes: 'Easy choice stroke. Long exhales.',
      }),
      createBlock('cooldown', {
        reps: 2,
        distance: 100,
        stroke: 'choice',
        intensity: 'easy',
        paceSec: 110,
        restSec: 15,
        notes: 'Loosen up and finish smooth.',
      }),
    ],
  },
];

export interface PresetDef {
  id: string;
  title: string;
  summary: string;
  section: SectionId;
  build: () => SwimBlock[];
}

export const PRESETS: PresetDef[] = [
  {
    id: 'easy-choice-400',
    title: 'Easy Choice 400',
    summary: '4 × 100 Choice · easy start to the session',
    section: 'warmup',
    build: () => [
      createBlock('warmup', {
        reps: 4,
        distance: 100,
        stroke: 'choice',
        intensity: 'easy',
        paceSec: 105,
        restSec: 20,
      }),
    ],
  },
  {
    id: 'kick-drill-300',
    title: 'Kick & Drill 300',
    summary: '6 × 50 Kick · relaxed technique work',
    section: 'warmup',
    build: () => [
      createBlock('warmup', {
        reps: 6,
        distance: 50,
        stroke: 'kick',
        intensity: 'easy',
        paceSec: 68,
        restSec: 22,
        notes: 'Alternate kick on a board with easy drill 25s.',
      }),
    ],
  },
  {
    id: 'aerobic-100s',
    title: 'Aerobic 100s',
    summary: '6 × 100 Freestyle · 1:35 pace, 0:15 rest',
    section: 'main',
    build: () => [
      createBlock('main', {
        reps: 6,
        distance: 100,
        stroke: 'freestyle',
        intensity: 'aerobic',
        paceSec: 95,
        restSec: 15,
        notes: 'Hold a steady rhythm. Breathe every 3 strokes.',
      }),
    ],
  },
  {
    id: 'threshold-100s',
    title: 'Threshold 100s',
    summary: '8 × 100 Freestyle · 1:25 pace, 0:15 rest',
    section: 'main',
    build: () => [
      createBlock('main', {
        reps: 8,
        distance: 100,
        stroke: 'freestyle',
        intensity: 'threshold',
        paceSec: 85,
        restSec: 15,
        notes: 'Strong and controlled. Keep turns tight.',
      }),
    ],
  },
  {
    id: 'sprint-50s',
    title: 'Sprint 50s',
    summary: '8 × 50 Freestyle · max speed, full recovery',
    section: 'main',
    build: () => [
      createBlock('main', {
        reps: 8,
        distance: 50,
        stroke: 'freestyle',
        intensity: 'sprint',
        paceSec: 64,
        restSec: 28,
        notes: 'Max speed with full recovery.',
      }),
    ],
  },
  {
    id: 'descending-100s',
    title: 'Descending 100s',
    summary: '6 × 100 Freestyle · each rep 3 s faster',
    section: 'main',
    build: () => [
      createBlock('main', {
        reps: 6,
        distance: 100,
        stroke: 'freestyle',
        intensity: 'fast',
        paceSec: 85,
        restSec: 20,
        notes: 'Each 100 is 3 seconds faster than the one before. Hold your stroke together.',
        descending: { enabled: true, stepSec: 3 },
      }),
    ],
  },
  {
    id: 'progressive-50s',
    title: 'Progressive 50s',
    summary: '8 × 50 Freestyle · pace drops each rep',
    section: 'main',
    build: () => [
      createBlock('main', {
        reps: 8,
        distance: 50,
        stroke: 'freestyle',
        intensity: 'fast',
        paceSec: 74,
        restSec: 21,
        notes: 'Send-off stays the same. Each 50 is a little faster than the last.',
        progressive: { enabled: true, stepSec: 2 },
      }),
    ],
  },
  {
    id: 'im-100s',
    title: 'IM 100s',
    summary: '4 × 100 Individual Medley · smooth transitions',
    section: 'main',
    build: () => [
      createBlock('main', {
        reps: 4,
        distance: 100,
        stroke: 'im',
        intensity: 'aerobic',
        paceSec: 100,
        restSec: 20,
        notes: 'Smooth transitions through all four strokes.',
      }),
    ],
  },
  {
    id: 'pull-200s',
    title: 'Pull 200s',
    summary: '4 × 200 Pull · long, strong pulls',
    section: 'main',
    build: () => [
      createBlock('main', {
        reps: 4,
        distance: 200,
        stroke: 'pull',
        intensity: 'aerobic',
        paceSec: 90,
        restSec: 15,
        notes: 'Long strokes. Use a pull buoy and steady breathing.',
      }),
    ],
  },
  {
    id: 'kick-50s',
    title: 'Kick 50s',
    summary: '8 × 50 Kick · steady aerobic kick',
    section: 'main',
    build: () => [
      createBlock('main', {
        reps: 8,
        distance: 50,
        stroke: 'kick',
        intensity: 'aerobic',
        paceSec: 70,
        restSec: 20,
        notes: 'Steady kick with a board.',
      }),
    ],
  },
  {
    id: 'distance-400s',
    title: 'Distance 400s',
    summary: '4 × 400 Freestyle · 1:30 pace, 0:20 rest',
    section: 'main',
    build: () => [
      createBlock('main', {
        reps: 4,
        distance: 400,
        stroke: 'freestyle',
        intensity: 'aerobic',
        paceSec: 90,
        restSec: 20,
        notes: 'Even pacing. Count strokes and stay relaxed.',
      }),
    ],
  },
  {
    id: 'easy-choice-200',
    title: 'Easy Choice 200',
    summary: '4 × 50 Choice · relaxed finish',
    section: 'cooldown',
    build: () => [
      createBlock('cooldown', {
        reps: 4,
        distance: 50,
        stroke: 'choice',
        intensity: 'easy',
        paceSec: 64,
        restSec: 38,
        notes: 'Long exhales. Let the heart rate settle.',
      }),
    ],
  },
  {
    id: 'easy-kick-200',
    title: 'Easy Kick 200',
    summary: '4 × 50 Kick · loose legs finish',
    section: 'cooldown',
    build: () => [
      createBlock('cooldown', {
        reps: 4,
        distance: 50,
        stroke: 'kick',
        intensity: 'easy',
        paceSec: 68,
        restSec: 30,
        notes: 'Easy kick with a board.',
      }),
    ],
  },
  {
    id: 'easy-choice-100s',
    title: 'Easy Choice 100s',
    summary: '2 × 100 Choice · calm finish',
    section: 'cooldown',
    build: () => [
      createBlock('cooldown', {
        reps: 2,
        distance: 100,
        stroke: 'choice',
        intensity: 'easy',
        paceSec: 110,
        restSec: 15,
        notes: 'Easy swimming. Finish smooth.',
      }),
    ],
  },
];
