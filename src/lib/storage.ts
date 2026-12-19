export const STORAGE_KEYS = {
  prefs: 'splitlab.prefs.v1',
  workouts: 'splitlab.workouts.v1',
  draft: 'splitlab.draft.v1',
} as const;

const PROBE_KEY = 'splitlab.probe.v1';

/**
 * Local storage with a transparent in-memory fallback.
 * If the browser blocks storage (private mode, disabled cookies, quota) every
 * read and write still works for this session, and `available` becomes false so
 * the UI can tell the user.
 */
class SafeStore {
  private availableState: boolean | null = null;
  private memory = new Map<string, string>();

  isAvailable(): boolean {
    if (this.availableState !== null) return this.availableState;
    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        this.availableState = false;
        return false;
      }
      window.localStorage.setItem(PROBE_KEY, '1');
      window.localStorage.removeItem(PROBE_KEY);
      this.availableState = true;
    } catch {
      this.availableState = false;
    }
    return this.availableState;
  }

  read(key: string): string | null {
    if (this.isAvailable()) {
      try {
        const value = window.localStorage.getItem(key);
        return value !== null ? value : this.memory.get(key) ?? null;
      } catch {
        this.availableState = false;
      }
    }
    return this.memory.get(key) ?? null;
  }

  write(key: string, value: string): boolean {
    this.memory.set(key, value);
    if (this.isAvailable()) {
      try {
        window.localStorage.setItem(key, value);
        return true;
      } catch {
        this.availableState = false;
      }
    }
    return false;
  }

  remove(key: string): boolean {
    this.memory.delete(key);
    if (this.isAvailable()) {
      try {
        window.localStorage.removeItem(key);
        return true;
      } catch {
        this.availableState = false;
      }
    }
    return false;
  }
}

export const storage = new SafeStore();

export function readJson(key: string): unknown {
  const raw = storage.read(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}
