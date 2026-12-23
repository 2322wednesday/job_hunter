// Device-local persistence of the app state: one IndexedDB record; a localStorage copy only while IndexedDB
// refuses to write. Both carry savedAt and the newer one wins, so a write that failed once never brings
// old data back.
import { del, get, set } from 'idb-keyval';
import type { PersistedState } from '../types/state';
import { smallStore } from './db';

type Saved = PersistedState & { savedAt?: number };
const KEY = 'job-hunter:state:v1';
let last = 0;
/** a write that takes longer counts as failed: the copy is written, too */
const SLOW_MS = 4000;
/** The saved state could not be read: nothing may be written over it. */
let blocked = false;

async function readDb(): Promise<Saved | undefined> {
  if (typeof indexedDB === 'undefined') return undefined;
  for (let i = 0; ; i++) {
    try {
      return await get<Saved>(KEY, smallStore);
    } catch (e) {
      if (i === 2) throw e;
      await new Promise((r) => setTimeout(r, 150 * (i + 1))); // iOS drops the connection now and then
    }
  }
}

function readCopy(): Saved | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
  } catch {
    return null;
  }
}

/** null = nothing saved yet. Rejects when there may be a state that cannot be read: show an error, not a new app. */
export async function loadState(): Promise<PersistedState | null> {
  const copy = readCopy();
  let db: Saved | undefined;
  try {
    db = await readDb();
  } catch (e) {
    if (!copy) {
      blocked = true;
      throw e;
    }
  }
  const best = db && copy ? ((copy.savedAt ?? 0) > (db.savedAt ?? 0) ? copy : db) : (db ?? copy);
  last = best?.savedAt ?? 0;
  return best;
}

/** Where the last save went: the database, only the copy in localStorage, or nowhere. */
export type SavedIn = 'db' | 'copy' | 'none';
let savedIn: SavedIn = 'db';
export const lastSave = (): SavedIn => savedIn;

const inTime = <T>(p: Promise<T>): Promise<T> => {
  let t: ReturnType<typeof setTimeout>;
  return Promise.race([p, new Promise<never>((_, no) => (t = setTimeout(() => no(new Error('no answer')), SLOW_MS)))]).finally(() => clearTimeout(t));
};

/** false = saved nowhere. */
export async function saveState(state: PersistedState): Promise<boolean> {
  savedIn = await writeState(state);
  return savedIn !== 'none';
}

/**
 * The saved state, if another window of the app has written one since this window last read or wrote: whoever answers on
 * top of older records would erase what was done there.
 */
export async function loadNewer(): Promise<PersistedState | null> {
  if (blocked) return null;
  const db = await get<Saved>(KEY, smallStore).catch(() => undefined);
  const copy = readCopy();
  const best = (copy?.savedAt ?? 0) > (db?.savedAt ?? 0) ? copy : db;
  if (!best?.savedAt || best.savedAt <= last) return null;
  last = best.savedAt;
  return best;
}

async function writeState(state: PersistedState): Promise<SavedIn> {
  if (blocked) return 'none';
  const rec: Saved = { ...state, savedAt: (last = Math.max(Date.now(), last + 1)) };
  try {
    await inTime(set(KEY, rec, smallStore));
  } catch {
    // connection lost, no answer or storage full: IndexedDB is tried again with the next save
    try {
      localStorage.setItem(KEY, JSON.stringify(rec));
      return 'copy';
    } catch {
      return 'none';
    }
  }
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* the older copy loses anyway */
  }
  return 'db';
}

export async function clearState(): Promise<void> {
  await del(KEY, smallStore).catch(() => undefined);
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** Ask the browser not to evict our storage (iOS grants it to Home Screen apps by heuristic). */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (await navigator.storage?.persisted?.()) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

/** Debounced saver; flush() writes immediately (pagehide, visibilitychange). What could not be saved is tried again with
 *  the next flush. `onSaved` hears of every write: false = saved nowhere. */
export function createSaver(delayMs = 400, onSaved?: (ok: boolean) => void) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: PersistedState | null = null;
  let writes = 0;
  let writing = Promise.resolve(true);
  const write = async (s: PersistedState): Promise<boolean> => {
    const mine = ++writes;
    const ok = await saveState(s);
    if (!ok && mine === writes) pending ??= s;
    onSaved?.(ok);
    return ok;
  };
  /** Resolves when everything is on disk; false = it is not. */
  const flush = (): Promise<boolean> => {
    if (timer) clearTimeout(timer);
    timer = null;
    const s = pending;
    pending = null;
    if (s) writing = write(s);
    return writing;
  };
  const schedule = (s: PersistedState) => {
    pending = s;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void flush(), delayMs);
  };
  const cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    pending = null;
    writes++;
  };
  return { schedule, flush, cancel };
}
