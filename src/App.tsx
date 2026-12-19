import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CloudOff } from 'lucide-react';
import type {
  PoolId,
  Preferences,
  SavedWorkout,
  SectionId,
  SendOffFormat,
  SplitInterval,
  SplitStrategy,
  StrokeId,
  SwimBlock,
  TabId,
  ThemePref,
} from './types';
import { Builder } from './components/Builder';
import { ExportDialog } from './components/ExportDialog';
import { Header } from './components/Header';
import { LogoMark } from './components/Logo';
import { PaceCalculator } from './components/PaceCalculator';
import { PrintSheet } from './components/PrintSheet';
import { SavedWorkouts } from './components/SavedWorkouts';
import { SendOffDialog } from './components/SendOffDialog';
import { SplitGenerator, type SplitCustomState } from './components/SplitGenerator';
import {
  ConfirmDialog,
  ToastViewport,
  type ToastItem,
  type ToastTone,
} from './components/ui';
import type { WorkoutExportData } from './lib/export';
import { printSheetView } from './lib/export';
import { convertDistance, POOLS } from './lib/pools';
import {
  sanitizeDraft,
  sanitizePreferences,
  sanitizeWorkouts,
} from './lib/sanitize';
import { generateSplits } from './lib/splits';
import { readJson, storage, STORAGE_KEYS } from './lib/storage';
import {
  canonicalizeBlocks,
  enforceBlock,
  makeId,
  normalizeWorkoutName,
  summarizeWorkout,
  workoutContentSnapshot,
  workoutSnapshot,
} from './lib/swim';
import {
  BLANK_WORKOUT_NAME,
  createBlock,
  DEFAULT_WORKOUT_NAME,
  starterBlocks,
} from './lib/templates';

type Theme = 'light' | 'dark';
type ExportTab = 'workout' | 'splits';
type ConfirmState = { kind: 'reset' } | { kind: 'open'; id: string } | null;

interface BootState {
  storageAvailable: boolean;
  themePref: ThemePref;
  systemTheme: Theme;
  pool: PoolId;
  name: string;
  blocks: SwimBlock[];
  currentSavedId: string | null;
  workouts: SavedWorkout[];
  sendOffFormat: SendOffFormat;
}

interface SendOffState {
  distance: number;
  swimCs: number;
  restCs: number;
  reps: number;
  format: SendOffFormat;
}

function prefersDark(): boolean {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}

function tabFromHash(hash: string): TabId | null {
  const clean = hash.replace(/^#/, '');
  if (clean === 'pace' || clean === 'splits' || clean === 'saved' || clean === 'builder') return clean;
  return null;
}

function readTabFromHash(): TabId {
  return tabFromHash(window.location.hash) ?? 'builder';
}

function loadBootState(): BootState {
  const storageAvailable = storage.isAvailable();
  const prefs = sanitizePreferences(readJson(STORAGE_KEYS.prefs));
  const workouts = sanitizeWorkouts(readJson(STORAGE_KEYS.workouts));
  const fallbackPool: PoolId = prefs.pool ?? 'SCY';
  const draft = sanitizeDraft(readJson(STORAGE_KEYS.draft), fallbackPool);
  const pool: PoolId = draft.exists ? draft.pool : fallbackPool;

  let name: string;
  let blocks: SwimBlock[];
  let currentSavedId: string | null;

  if (draft.exists) {
    name = draft.name;
    blocks = draft.blocks;
    currentSavedId =
      draft.currentSavedId && workouts.some((workout) => workout.id === draft.currentSavedId)
        ? draft.currentSavedId
        : null;
  } else {
    name = DEFAULT_WORKOUT_NAME;
    blocks = starterBlocks();
    currentSavedId = null;
  }

  return {
    storageAvailable,
    themePref: prefs.theme === 'light' || prefs.theme === 'dark' ? prefs.theme : null,
    systemTheme: prefersDark() ? 'dark' : 'light',
    pool,
    name,
    blocks,
    currentSavedId,
    workouts,
    sendOffFormat: prefs.sendOffFormat ?? 'm:ss',
  };
}

function cloneBlocks(blocks: SwimBlock[]): SwimBlock[] {
  return blocks.map((block) => ({
    ...block,
    negativeSplit: { ...block.negativeSplit },
    descending: { ...block.descending },
    progressive: { ...block.progressive },
  }));
}

function copyName(base: string, existing: SavedWorkout[]): string {
  const names = new Set(existing.map((workout) => workout.name.toLowerCase()));
  const root = base.slice(0, 52).trim() || 'Workout';
  let candidate = `${root} copy`;
  let counter = 2;
  while (names.has(candidate.toLowerCase())) {
    candidate = `${root} copy ${counter}`;
    counter += 1;
  }
  return candidate.slice(0, 60);
}

export default function App() {
  const [boot] = useState<BootState>(loadBootState);

  /* ----------------------------- toast system ---------------------------- */
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastCounter = useRef(0);
  const toastTimers = useRef<Map<number, number>>(new Map());

  const dismissToast = useCallback((id: number) => {
    const timer = toastTimers.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      toastTimers.current.delete(id);
    }
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback(
    (
      message: string,
      tone: ToastTone = 'info',
      options?: { actionLabel?: string; onAction?: () => void; duration?: number },
    ) => {
      toastCounter.current += 1;
      const id = toastCounter.current;
      const item: ToastItem = {
        id,
        tone,
        message,
        actionLabel: options?.actionLabel,
        onAction: options?.onAction,
      };
      setToasts((previous) => [...previous.slice(-2), item]);
      const timer = window.setTimeout(() => {
        toastTimers.current.delete(id);
        setToasts((previous) => previous.filter((toast) => toast.id !== id));
      }, options?.duration ?? 4400);
      toastTimers.current.set(id, timer);
    },
    [],
  );

  useEffect(
    () => () => {
      for (const timer of toastTimers.current.values()) window.clearTimeout(timer);
    },
    [],
  );

  /* ------------------------------- app state ----------------------------- */
  const [storageAvailable, setStorageAvailable] = useState(boot.storageAvailable);
  const [themePref, setThemePref] = useState<ThemePref>(boot.themePref);
  const [systemTheme, setSystemTheme] = useState<Theme>(boot.systemTheme);
  const [pool, setPool] = useState<PoolId>(boot.pool);
  const [name, setName] = useState(boot.name);
  const [blocks, setBlocks] = useState<SwimBlock[]>(boot.blocks);
  const [currentSavedId, setCurrentSavedId] = useState<string | null>(boot.currentSavedId);
  const [workouts, setWorkouts] = useState<SavedWorkout[]>(boot.workouts);
  const [tab, setTab] = useState<TabId>(readTabFromHash);

  const [paceDistance, setPaceDistance] = useState(100);
  const [paceTimeCs, setPaceTimeCs] = useState(8500);
  const [paceStroke, setPaceStroke] = useState<StrokeId>('freestyle');

  const [splitDistance, setSplitDistance] = useState(200);
  const [splitTargetCs, setSplitTargetCs] = useState(15000);
  const [splitInterval, setSplitInterval] = useState<SplitInterval>(50);
  const [splitStrategy, setSplitStrategy] = useState<SplitStrategy>('negative');
  const [splitStepCs, setSplitStepCs] = useState(50);
  const [splitCustom, setSplitCustom] = useState<SplitCustomState | null>(null);

  const [sendOff, setSendOff] = useState<SendOffState>(() => ({
    distance: 100,
    swimCs: 8000,
    restCs: 2000,
    reps: 6,
    format: boot.sendOffFormat,
  }));
  const [sendOffOpen, setSendOffOpen] = useState(false);

  const [exportOpen, setExportOpen] = useState(false);
  const [exportTab, setExportTab] = useState<ExportTab>('workout');
  const [confirm, setConfirm] = useState<ConfirmState>(null);

  const undoGeneration = useRef(0);
  const theme: Theme = themePref ?? systemTheme;

  /* ------------------------------- effects ------------------------------- */
  useEffect(() => {
    let query: MediaQueryList;
    try {
      query = window.matchMedia('(prefers-color-scheme: dark)');
    } catch {
      return undefined;
    }
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? 'dark' : 'light');
    };
    query.addEventListener('change', handleChange);
    return () => query.removeEventListener('change', handleChange);
  }, []);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0C0C0E' : '#F5F5F7');
  }, [theme]);

  useEffect(() => {
    const payload: Preferences = {
      theme: themePref,
      pool,
      sendOffFormat: sendOff.format,
    };
    const ok = storage.write(STORAGE_KEYS.prefs, JSON.stringify(payload));
    if (!ok) setStorageAvailable(false);
  }, [themePref, pool, sendOff.format]);

  useEffect(() => {
    const ok = storage.write(
      STORAGE_KEYS.draft,
      JSON.stringify({ name, pool, blocks, currentSavedId }),
    );
    if (!ok) setStorageAvailable(false);
  }, [name, pool, blocks, currentSavedId]);

  useEffect(() => {
    const ok = storage.write(STORAGE_KEYS.workouts, JSON.stringify(workouts));
    if (!ok) setStorageAvailable(false);
  }, [workouts]);

  useEffect(() => {
    const initial = readTabFromHash();
    if (window.location.hash !== `#${initial}`) {
      window.history.replaceState(null, '', `#${initial}`);
    }
    const handleHash = () => {
      const next = tabFromHash(window.location.hash);
      // In-page anchors such as #main-content must not change the active tab.
      if (!next) return;
      setTab(next);
      window.scrollTo({ top: 0, left: 0 });
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  /* ------------------------------ derived data --------------------------- */
  const summary = useMemo(() => summarizeWorkout(blocks), [blocks]);

  const savedRecord = useMemo(
    () => (currentSavedId ? workouts.find((workout) => workout.id === currentSavedId) ?? null : null),
    [currentSavedId, workouts],
  );

  const currentSnapshot = useMemo(() => workoutSnapshot(name, pool, blocks), [name, pool, blocks]);
  const savedSnapshot = savedRecord
    ? workoutSnapshot(savedRecord.name, savedRecord.pool, savedRecord.blocks)
    : null;
  const isDirty = savedRecord ? currentSnapshot !== savedSnapshot : true;
  const isSavedClean = savedRecord !== null && !isDirty;

  const pristineSnapshot = useMemo(
    () => workoutContentSnapshot(DEFAULT_WORKOUT_NAME, pool, starterBlocks()),
    [pool],
  );
  const isPristineStarter =
    currentSavedId === null && workoutContentSnapshot(name, pool, blocks) === pristineSnapshot;
  const hasWork = blocks.length > 0 || normalizeWorkoutName(name) !== BLANK_WORKOUT_NAME;
  const hasUnsavedWork = savedRecord ? isDirty : !isPristineStarter && hasWork;

  const splitSchedule = useMemo(
    () =>
      generateSplits({
        pool,
        totalDistance: splitDistance,
        targetCs: splitTargetCs,
        splitInterval,
        strategy: splitStrategy,
        stepCs: splitStepCs,
        customKey: splitCustom?.key ?? null,
        customTimesCs: splitCustom?.timesCs ?? null,
      }),
    [
      pool,
      splitDistance,
      splitTargetCs,
      splitInterval,
      splitStrategy,
      splitStepCs,
      splitCustom,
    ],
  );

  const workoutExportData = useMemo<WorkoutExportData>(
    () => ({ name, pool, blocks, summary }),
    [name, pool, blocks, summary],
  );

  /* ------------------------------ navigation ----------------------------- */
  const navigate = useCallback((next: TabId) => {
    setTab(next);
    const target = `#${next}`;
    if (window.location.hash !== target) window.history.replaceState(null, '', target);
    window.scrollTo({ top: 0, left: 0 });
  }, []);

  const toggleTheme = () => {
    setThemePref(theme === 'dark' ? 'light' : 'dark');
  };

  /* ----------------------------- block actions --------------------------- */
  const handleNameChange = (nextName: string) => {
    setName(nextName.slice(0, 60));
  };

  const handleUpdateBlock = (id: string, updater: (block: SwimBlock) => SwimBlock) => {
    setBlocks((previous) =>
      canonicalizeBlocks(previous.map((block) => (block.id === id ? updater(block) : block))),
    );
  };

  const handleAddSet = (section: SectionId) => {
    const block =
      section === 'warmup'
        ? createBlock('warmup', {
            reps: 4,
            distance: 100,
            stroke: 'choice',
            intensity: 'easy',
            paceSec: 105,
            restSec: 20,
          })
        : section === 'cooldown'
          ? createBlock('cooldown', {
              reps: 2,
              distance: 100,
              stroke: 'choice',
              intensity: 'easy',
              paceSec: 110,
              restSec: 15,
            })
          : createBlock('main', {
              reps: 4,
              distance: 100,
              stroke: 'freestyle',
              intensity: 'aerobic',
              paceSec: 95,
              restSec: 15,
            });
    setBlocks((previous) => canonicalizeBlocks([...previous, block]));
  };

  const handleAddBlocks = (newBlocks: SwimBlock[]) => {
    if (newBlocks.length === 0) return;
    setBlocks((previous) => canonicalizeBlocks([...previous, ...newBlocks]));
  };

  const handleDuplicateBlock = (id: string) => {
    setBlocks((previous) => {
      const index = previous.findIndex((block) => block.id === id);
      if (index < 0) return previous;
      const copy: SwimBlock = {
        ...cloneBlocks([previous[index]])[0],
        id: makeId('set'),
      };
      const next = [...previous];
      next.splice(index + 1, 0, copy);
      return canonicalizeBlocks(next);
    });
  };

  const handleDeleteBlock = (id: string) => {
    const removed = blocks.find((block) => block.id === id);
    if (!removed) return;
    const generation = undoGeneration.current;
    setBlocks((previous) => previous.filter((block) => block.id !== id));
    notify('Set removed from the workout.', 'info', {
      actionLabel: 'Undo',
      duration: 6500,
      onAction: () => {
        if (generation !== undoGeneration.current) {
          notify('That set can no longer be restored.', 'info');
          return;
        }
        setBlocks((previous) => {
          if (previous.some((block) => block.id === removed.id)) return previous;
          return canonicalizeBlocks([...previous, removed]);
        });
      },
    });
  };

  const handleMoveBlock = (id: string, direction: -1 | 1) => {
    setBlocks((previous) => {
      const current = canonicalizeBlocks(previous);
      const index = current.findIndex((block) => block.id === id);
      if (index < 0) return previous;
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= current.length) return previous;
      if (current[targetIndex].section !== current[index].section) return previous;
      const next = [...current];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return canonicalizeBlocks(next);
    });
  };

  /* --------------------------- save / reset / open ----------------------- */
  const handleSave = () => {
    if (blocks.length === 0) {
      notify('Add at least one set before saving.', 'info');
      return;
    }
    const cleanName = normalizeWorkoutName(name);
    if (name !== cleanName) setName(cleanName);
    const now = Date.now();
    const existing = currentSavedId
      ? workouts.find((workout) => workout.id === currentSavedId)
      : undefined;

    if (existing) {
      setWorkouts((previous) =>
        previous.map((workout) =>
          workout.id === existing.id
            ? {
                ...workout,
                name: cleanName,
                pool,
                blocks: cloneBlocks(blocks),
                updatedAt: now,
              }
            : workout,
        ),
      );
      notify(
        storageAvailable
          ? `Updated “${cleanName}” in your library.`
          : `Updated “${cleanName}” for this session only. Browser storage is unavailable.`,
        storageAvailable ? 'success' : 'warning',
      );
    } else {
      const record: SavedWorkout = {
        id: makeId('workout'),
        name: cleanName,
        pool,
        blocks: cloneBlocks(blocks),
        createdAt: now,
        updatedAt: now,
      };
      setWorkouts((previous) => [record, ...previous]);
      setCurrentSavedId(record.id);
      notify(
        storageAvailable
          ? `“${cleanName}” saved to your library.`
          : `“${cleanName}” saved for this session only. Browser storage is unavailable.`,
        storageAvailable ? 'success' : 'warning',
      );
    }
  };

  const performReset = () => {
    undoGeneration.current += 1;
    setBlocks([]);
    setName(BLANK_WORKOUT_NAME);
    setCurrentSavedId(null);
    notify('Workout reset. Saved workouts were not touched.', 'info');
  };

  const handleResetRequest = () => {
    if (isPristineStarter) {
      performReset();
      return;
    }
    if (blocks.length === 0 && !hasUnsavedWork) {
      performReset();
      return;
    }
    setConfirm({ kind: 'reset' });
  };

  const adaptToolsToPool = (from: PoolId, to: PoolId): boolean => {
    if (from === to) return false;
    let changed = false;
    const nextPace = convertDistance(paceDistance, from, to);
    if (nextPace !== paceDistance) changed = true;
    setPaceDistance(nextPace);

    const nextSplit = convertDistance(splitDistance, from, to);
    if (nextSplit !== splitDistance) changed = true;
    setSplitDistance(nextSplit);

    const nextSendOff = convertDistance(sendOff.distance, from, to);
    if (nextSendOff !== sendOff.distance) changed = true;
    setSendOff((previous) => ({ ...previous, distance: nextSendOff }));

    const nextLength = POOLS[to].length;
    if (splitInterval % nextLength !== 0) {
      setSplitInterval(50);
      changed = true;
    }
    setSplitCustom(null);
    return changed;
  };

  const performOpen = (record: SavedWorkout) => {
    undoGeneration.current += 1;
    const poolChanged = pool !== record.pool;
    if (poolChanged) adaptToolsToPool(pool, record.pool);
    setPool(record.pool);
    setName(record.name);
    setBlocks(canonicalizeBlocks(cloneBlocks(record.blocks)));
    setCurrentSavedId(record.id);
    navigate('builder');
    const poolNote = poolChanged
      ? ` Pool set to ${record.pool} (${POOLS[record.pool].lengthLabel}).`
      : '';
    notify(`Opened “${record.name}” from your library.${poolNote}`, 'success');
  };

  const handleOpenSaved = (id: string) => {
    const record = workouts.find((workout) => workout.id === id);
    if (!record) {
      notify('That saved workout could not be found.', 'error');
      return;
    }
    if (currentSavedId === id && !isDirty) {
      navigate('builder');
      return;
    }
    if (hasUnsavedWork) {
      setConfirm({ kind: 'open', id });
      return;
    }
    performOpen(record);
  };

  const handleRenameSaved = (id: string, nextName: string) => {
    const cleanName = normalizeWorkoutName(nextName);
    const target = workouts.find((workout) => workout.id === id);
    if (!target) return;
    setWorkouts((previous) =>
      previous.map((workout) =>
        workout.id === id ? { ...workout, name: cleanName, updatedAt: Date.now() } : workout,
      ),
    );
    if (currentSavedId === id) setName(cleanName);
    notify(`Renamed to “${cleanName}”.`, 'success');
  };

  const handleDuplicateSaved = (id: string) => {
    const target = workouts.find((workout) => workout.id === id);
    if (!target) return;
    const now = Date.now();
    const duplicate: SavedWorkout = {
      ...target,
      id: makeId('workout'),
      name: copyName(target.name, workouts),
      blocks: cloneBlocks(target.blocks),
      createdAt: now,
      updatedAt: now,
    };
    setWorkouts((previous) => [duplicate, ...previous]);
    notify(`Duplicated as “${duplicate.name}”.`, 'success');
  };

  const handleDeleteSaved = (id: string) => {
    const target = workouts.find((workout) => workout.id === id);
    if (!target) return;
    setWorkouts((previous) => previous.filter((workout) => workout.id !== id));
    if (currentSavedId === id) setCurrentSavedId(null);
    notify(`Deleted “${target.name}” from your library.`, 'info');
  };

  /* ------------------------------ pool changes --------------------------- */
  const handlePoolChange = (nextPool: PoolId) => {
    if (nextPool === pool) return;
    const previousPool = pool;
    const nextInfo = POOLS[nextPool];
    let blocksChanged = false;

    const convertedBlocks = blocks.map((block) => {
      const nextDistance = convertDistance(block.distance, previousPool, nextPool);
      if (nextDistance !== block.distance) blocksChanged = true;
      return enforceBlock({
        ...block,
        distance: nextDistance,
        negativeSplit: {
          ...block.negativeSplit,
          segments: nextDistance < 100 ? 2 : block.negativeSplit.segments,
        },
      });
    });

    const toolsChanged = adaptToolsToPool(previousPool, nextPool);
    setPool(nextPool);
    setBlocks(canonicalizeBlocks(convertedBlocks));

    const previousInfo = POOLS[previousPool];
    let message: string;
    if (previousInfo.unit !== nextInfo.unit) {
      message = `Pool set to ${nextInfo.id} (${nextInfo.lengthLabel} pool). Distances were converted from ${previousInfo.unitName} to ${nextInfo.unitName} and rounded to ${nextInfo.length} ${nextInfo.unit} lengths.`;
    } else if (blocksChanged || toolsChanged) {
      message = `Pool set to ${nextInfo.id} (${nextInfo.lengthLabel} pool). Distances were rounded to ${nextInfo.length} ${nextInfo.unit} lengths.`;
    } else {
      message = `Pool set to ${nextInfo.id} · ${nextInfo.name} (${nextInfo.lengthLabel} pool).`;
    }
    notify(message, 'info');
  };

  /* ----------------------------- tool handlers --------------------------- */
  const handleSplitDistanceChange = (nextDistance: number) => {
    setSplitDistance(nextDistance);
    setSplitCustom(null);
  };

  const handleSplitTargetChange = (nextTarget: number) => {
    setSplitTargetCs(nextTarget);
    setSplitCustom(null);
  };

  const handleSplitIntervalChange = (nextInterval: SplitInterval) => {
    setSplitInterval(nextInterval);
    setSplitCustom(null);
  };

  const handleSplitStrategyChange = (nextStrategy: SplitStrategy) => {
    if (nextStrategy === splitStrategy) return;
    setSplitStrategy(nextStrategy);
    setSplitCustom(null);
  };

  const handleSplitStepChange = (nextStep: number) => {
    setSplitStepCs(nextStep);
  };

  const handleSplitCustomChange = (nextCustom: SplitCustomState | null) => {
    setSplitCustom(nextCustom);
  };

  const openExport = () => {
    setExportTab(tab === 'splits' ? 'splits' : 'workout');
    setExportOpen(true);
  };

  const handlePrint = (kind: ExportTab) => {
    setExportOpen(false);
    printSheetView(kind, () => {
      notify('Could not open the print dialog. Use Download PDF instead.', 'error');
    });
  };

  /* --------------------------------- render ------------------------------ */
  const confirmTarget =
    confirm?.kind === 'open'
      ? workouts.find((workout) => workout.id === confirm.id) ?? null
      : null;
  const confirmOpen = confirm !== null && (confirm.kind === 'reset' || confirmTarget !== null);
  const confirmIsOpenKind = confirm?.kind === 'open';
  const confirmTitle = confirmIsOpenKind
    ? `Open “${confirmTarget?.name ?? 'workout'}”?`
    : 'Reset this workout?';
  const confirmMessage = confirmIsOpenKind ? (
    <>
      Your current workout has unsaved changes. Opening{' '}
      <strong>{confirmTarget?.name ?? 'this saved workout'}</strong> will replace them.
    </>
  ) : (
    <>
      This clears all sets and resets the builder to a blank workout. Saved workouts in your
      library are not affected.
    </>
  );

  return (
    <>
      <div className="app-root">
        <a
          className="skip-link"
          href="#main-content"
          onClick={(event) => {
            event.preventDefault();
            const main = document.getElementById('main-content');
            if (!main) return;
            main.focus({ preventScroll: true });
            main.scrollIntoView({ block: 'start' });
          }}
        >
          Skip to content
        </a>

        <Header
          activeTab={tab}
          theme={theme}
          onNavigate={navigate}
          onToggleTheme={toggleTheme}
          onReset={handleResetRequest}
          onExport={openExport}
        />

        {!storageAvailable ? (
          <div className="storage-banner" role="status">
            <div className="storage-banner-inner">
              <CloudOff size={16} strokeWidth={2} aria-hidden="true" />
              <span>
                Browser storage is unavailable. Saved workouts and preferences will last only for
                this session.
              </span>
            </div>
          </div>
        ) : null}

        <main id="main-content" className="app-main" tabIndex={-1}>
          {tab === 'builder' ? (
            <Builder
              pool={pool}
              name={name}
              blocks={blocks}
              summary={summary}
              currentSavedId={currentSavedId}
              isSavedClean={isSavedClean}
              onNameChange={handleNameChange}
              onPoolChange={handlePoolChange}
              onAddSet={handleAddSet}
              onAddBlocks={handleAddBlocks}
              onUpdateBlock={handleUpdateBlock}
              onDeleteBlock={handleDeleteBlock}
              onDuplicateBlock={handleDuplicateBlock}
              onMoveBlock={handleMoveBlock}
              onSave={handleSave}
              onOpenSendOff={() => setSendOffOpen(true)}
              notify={notify}
            />
          ) : null}

          {tab === 'pace' ? (
            <PaceCalculator
              pool={pool}
              onPoolChange={handlePoolChange}
              distance={paceDistance}
              onDistanceChange={setPaceDistance}
              timeCs={paceTimeCs}
              onTimeChange={setPaceTimeCs}
              stroke={paceStroke}
              onStrokeChange={setPaceStroke}
            />
          ) : null}

          {tab === 'splits' ? (
            <SplitGenerator
              pool={pool}
              onPoolChange={handlePoolChange}
              distance={splitDistance}
              onDistanceChange={handleSplitDistanceChange}
              targetCs={splitTargetCs}
              onTargetChange={handleSplitTargetChange}
              splitInterval={splitInterval}
              onIntervalChange={handleSplitIntervalChange}
              strategy={splitStrategy}
              onStrategyChange={handleSplitStrategyChange}
              stepCs={splitStepCs}
              onStepChange={handleSplitStepChange}
              custom={splitCustom}
              onCustomChange={handleSplitCustomChange}
              schedule={splitSchedule}
              workoutName={name}
              notify={notify}
            />
          ) : null}

          {tab === 'saved' ? (
            <SavedWorkouts
              workouts={workouts}
              currentSavedId={currentSavedId}
              currentDirty={isDirty}
              hasCurrentBlocks={blocks.length > 0}
              currentSavedClean={isSavedClean}
              onOpen={handleOpenSaved}
              onRename={handleRenameSaved}
              onDuplicate={handleDuplicateSaved}
              onDelete={handleDeleteSaved}
              onGoBuilder={() => navigate('builder')}
              onSaveCurrent={handleSave}
            />
          ) : null}
        </main>

        <footer className="app-footer">
          <div className="app-footer-inner">
            <span className="footer-brand">
              <LogoMark size={17} />
              SplitLab
            </span>
            <span>Private by design. Your workouts stay in this browser.</span>
          </div>
        </footer>

        <ExportDialog
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          initialTab={exportTab}
          workout={workoutExportData}
          split={splitSchedule}
          notify={notify}
          onPrint={handlePrint}
        />

        <SendOffDialog
          open={sendOffOpen}
          onClose={() => setSendOffOpen(false)}
          pool={pool}
          onPoolChange={handlePoolChange}
          distance={sendOff.distance}
          onDistanceChange={(distance) => setSendOff((previous) => ({ ...previous, distance }))}
          swimCs={sendOff.swimCs}
          onSwimChange={(swimCs) => setSendOff((previous) => ({ ...previous, swimCs }))}
          restCs={sendOff.restCs}
          onRestChange={(restCs) => setSendOff((previous) => ({ ...previous, restCs }))}
          reps={sendOff.reps}
          onRepsChange={(reps) => setSendOff((previous) => ({ ...previous, reps }))}
          format={sendOff.format}
          onFormatChange={(format) => setSendOff((previous) => ({ ...previous, format }))}
        />

        <ConfirmDialog
          open={confirmOpen}
          title={confirmTitle}
          message={confirmMessage}
          confirmLabel={confirmIsOpenKind ? 'Open saved workout' : 'Reset workout'}
          tone="danger"
          onConfirm={() => {
            if (!confirm) return;
            if (confirm.kind === 'reset') {
              performReset();
            } else if (confirmTarget) {
              performOpen(confirmTarget);
            }
            setConfirm(null);
          }}
          onCancel={() => setConfirm(null)}
        />

        <ToastViewport toasts={toasts} onDismiss={dismissToast} />
      </div>

      <PrintSheet workout={workoutExportData} split={splitSchedule} />
    </>
  );
}
