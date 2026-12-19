import { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  FolderOpen,
  Pencil,
  Plus,
  Repeat,
  Ruler,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { SavedWorkout } from '../types';
import { POOLS } from '../lib/pools';
import {
  formatNumber,
  SECTIONS,
  summarizeWorkout,
} from '../lib/swim';
import { formatTimeCs } from '../lib/time';
import { Button, ConfirmDialog, PromptDialog } from './ui';

interface SavedWorkoutsProps {
  workouts: SavedWorkout[];
  currentSavedId: string | null;
  currentDirty: boolean;
  hasCurrentBlocks: boolean;
  currentSavedClean: boolean;
  onOpen: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onGoBuilder: () => void;
  onSaveCurrent: () => void;
}

function formatUpdated(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  if (Number.isNaN(date.getTime())) return 'recently';
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(date);
  if (sameDay) return `today at ${time}`;
  const sameYear = date.getFullYear() === now.getFullYear();
  const day = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' as const }),
  }).format(date);
  return `${day} at ${time}`;
}

function EmptyLibraryArt() {
  return (
    <svg className="library-art" viewBox="0 0 180 96" aria-hidden="true">
      <rect x="10" y="8" width="160" height="80" rx="22" className="library-art-bg" />
      <path
        d="M34 36c10 0 10-8 20-8s10 8 20 8 10-8 20-8 10 8 20 8 10-8 20-8"
        className="library-art-wave library-art-wave--1"
      />
      <path
        d="M34 52c10 0 10-8 20-8s10 8 20 8 10-8 20-8 10 8 20 8 10-8 20-8"
        className="library-art-wave library-art-wave--2"
      />
      <path
        d="M34 68c10 0 10-8 20-8s10 8 20 8 10-8 20-8 10 8 20 8 10-8 20-8"
        className="library-art-wave library-art-wave--3"
      />
      <circle cx="145" cy="25" r="8" className="library-art-buoy" />
    </svg>
  );
}

export function SavedWorkouts({
  workouts,
  currentSavedId,
  currentDirty,
  hasCurrentBlocks,
  currentSavedClean,
  onOpen,
  onRename,
  onDuplicate,
  onDelete,
  onGoBuilder,
  onSaveCurrent,
}: SavedWorkoutsProps) {
  const [query, setQuery] = useState('');
  const [renameTarget, setRenameTarget] = useState<SavedWorkout | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavedWorkout | null>(null);

  const sorted = [...workouts].sort((a, b) => b.updatedAt - a.updatedAt);
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = normalizedQuery
    ? sorted.filter((workout) => workout.name.toLowerCase().includes(normalizedQuery))
    : sorted;

  const saveLabel = currentSavedClean
    ? 'Current workout saved'
    : currentSavedId
      ? 'Save current changes'
      : 'Save current workout';

  return (
    <div className="page saved-page">
      <div className="page-head">
        <div className="page-head-main">
          <div className="eyebrow">Saved Workouts</div>
          <h1 className="page-title">Your workout library.</h1>
          <p className="page-sub">
            Stored on this device only. No account, no cloud, no server. Each workout keeps its
            pool format, sets and notes.
          </p>
        </div>
        <div className="builder-actions">
          <Button
            variant={currentSavedClean || !hasCurrentBlocks ? 'secondary' : 'primary'}
            icon={currentSavedClean ? Check : Save}
            disabled={currentSavedClean || !hasCurrentBlocks}
            onClick={onSaveCurrent}
            title={
              !hasCurrentBlocks
                ? 'Add at least one set in Set Builder first'
                : currentSavedClean
                  ? 'The current workout is already saved'
                  : undefined
            }
          >
            {!hasCurrentBlocks ? 'No workout to save' : saveLabel}
          </Button>
        </div>
      </div>

      {workouts.length === 0 ? (
        <section className="library-empty" aria-label="Empty workout library">
          <EmptyLibraryArt />
          <h2>No saved workouts yet</h2>
          <p>
            Build a workout in Set Builder, then save it here for quick access before your next
            practice.
          </p>
          <div className="library-empty-actions">
            <Button variant="primary" icon={Plus} onClick={onGoBuilder}>
              Go to Set Builder
            </Button>
            {hasCurrentBlocks && !currentSavedClean ? (
              <Button variant="secondary" icon={Save} onClick={onSaveCurrent}>
                Save current workout
              </Button>
            ) : null}
          </div>
        </section>
      ) : (
        <>
          <div className="library-toolbar">
            <div className="search-field">
              <Search size={16} strokeWidth={2} aria-hidden="true" />
              <input
                type="text"
                value={query}
                placeholder="Search saved workouts"
                aria-label="Search saved workouts"
                autoComplete="off"
                onChange={(event) => setQuery(event.target.value)}
              />
              {query ? (
                <button
                  type="button"
                  className="search-clear"
                  aria-label="Clear search"
                  onClick={() => setQuery('')}
                >
                  <X size={14} strokeWidth={2.2} aria-hidden="true" />
                </button>
              ) : null}
            </div>
            <span className="library-count" aria-live="polite">
              {normalizedQuery
                ? `${filtered.length} of ${workouts.length} workouts`
                : `${workouts.length} ${workouts.length === 1 ? 'workout' : 'workouts'}`}
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="library-no-results">
              <h2>No workouts match “{query.trim()}”</h2>
              <p>Try a shorter search or clear the filter to see your full library.</p>
              <Button variant="secondary" size="sm" onClick={() => setQuery('')}>
                Clear search
              </Button>
            </div>
          ) : (
            <div className="saved-list">
              {filtered.map((workout) => {
                const info = POOLS[workout.pool];
                const summary = summarizeWorkout(workout.blocks);
                const duration = formatTimeCs(summary.durationCs, {
                  precision: 'auto',
                  minutes: 'pad',
                });
                const isCurrent = workout.id === currentSavedId;
                const isDirty = isCurrent && currentDirty;
                return (
                  <article
                    key={workout.id}
                    className={`saved-card ${isCurrent ? 'is-current' : ''}`}
                    aria-label={`Saved workout: ${workout.name}`}
                  >
                    <div className="saved-card-body">
                      <div className="saved-title-row">
                        <h2>{workout.name}</h2>
                        <span className="badge badge--pool">
                          {info.id} · {info.lengthLabel}
                        </span>
                        {isCurrent ? (
                          <span className={`badge ${isDirty ? 'badge--warning' : 'badge--accent'}`}>
                            {isDirty ? 'Open · unsaved changes' : 'Open in builder'}
                          </span>
                        ) : null}
                      </div>
                      <p className="saved-updated">Updated {formatUpdated(workout.updatedAt)}</p>

                      <div className="saved-stats">
                        <span>
                          <Ruler size={14} strokeWidth={2} aria-hidden="true" />
                          {formatNumber(summary.distance)} {info.unit}
                        </span>
                        <span>
                          <Clock size={14} strokeWidth={2} aria-hidden="true" />
                          {duration}
                        </span>
                        <span>
                          <Repeat size={14} strokeWidth={2} aria-hidden="true" />
                          {summary.setCount} {summary.setCount === 1 ? 'set' : 'sets'} ·{' '}
                          {formatNumber(summary.reps)} reps
                        </span>
                      </div>

                      {summary.setCount > 0 ? (
                        <div className="saved-sections">
                          {SECTIONS.map((section) => {
                            const stats = summary.sections[section.id];
                            if (stats.sets === 0) return null;
                            return (
                              <span
                                key={section.id}
                                className={`saved-section-chip saved-section-chip--${section.id}`}
                              >
                                <i aria-hidden="true" />
                                {section.label} · {formatNumber(stats.distance)} {info.unit}
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="saved-empty-note">This saved workout has no sets.</p>
                      )}
                    </div>

                    <div className="saved-actions">
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={Pencil}
                        onClick={() => setRenameTarget(workout)}
                        aria-label={`Rename ${workout.name}`}
                      >
                        Rename
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={Copy}
                        onClick={() => onDuplicate(workout.id)}
                        aria-label={`Duplicate ${workout.name}`}
                      >
                        Duplicate
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={Trash2}
                        className="danger-hover"
                        onClick={() => setDeleteTarget(workout)}
                        aria-label={`Delete ${workout.name}`}
                      >
                        Delete
                      </Button>
                      <span className="saved-actions-spacer" />
                      <Button
                        variant="primary"
                        size="sm"
                        icon={FolderOpen}
                        onClick={() => onOpen(workout.id)}
                        aria-label={`Open ${workout.name}`}
                      >
                        Open workout
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          <p className="library-footnote">
            Clearing this browser&apos;s site data removes saved workouts. Export a PDF or CSV for
            a permanent copy.
          </p>
        </>
      )}

      <PromptDialog
        open={renameTarget !== null}
        title="Rename workout"
        description="Give this saved workout a new name."
        label="Workout name"
        initialValue={renameTarget?.name ?? ''}
        submitLabel="Save name"
        onSubmit={(value) => {
          if (renameTarget) {
            onRename(renameTarget.id, value);
            setRenameTarget(null);
          }
        }}
        onCancel={() => setRenameTarget(null)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete saved workout?"
        message={
          <>
            <strong>{deleteTarget?.name ?? 'This workout'}</strong> will be removed from your
            library. This cannot be undone.
          </>
        }
        confirmLabel="Delete workout"
        tone="danger"
        onConfirm={() => {
          if (deleteTarget) {
            onDelete(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
