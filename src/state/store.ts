// Global app state (zustand), saved to IndexedDB. Actions copy the slices they touch, never mutate.
import { create } from 'zustand';
import type {
  AbcDir,
  AptRun,
  DayKey,
  ExamResult,
  GameResult,
  LetterStat,
  Module,
  PersistedState,
  QuestionReport,
  QState,
  Settings,
  StreakEvent,
} from '../types/state';
import { clearState, createSaver, loadNewer, loadState, requestPersistence } from '../lib/storage';
import { dayXp, emptyStats, normDay, TIERS, QUALIFY, touchStreak } from '../lib/gamify';
import { record, type Attempt } from '../lib/review';
import { dayKey } from '../lib/dates';
import { cleanPetName } from '../pet/pet';
import { nextRecent } from '../abc/stats';
import { toast } from '../components/ui';

/**
 * To be raised when an older app would misread the records: it then refuses the backup (src/me/backup.ts).
 * 2: an answer can belong to other numbers of a question (QState.twin, AptRun.twins); 1.0.3 took it for one to the book's.
 */
export const SCHEMA_VERSION = 2;
/** kept per game and mode, so that much 연습 does not push the results of 실전 out; older plays are dropped */
export const MAX_GAME_RESULTS = 200;

export const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  goalTier: 'steady',
  sound: true,
  theme: 'system',
  textSize: 'm',
  apt: { count: 10, order: 'smart', feedback: 'now', timer: 'pace', numbers: 'new' },
  backupRemindDays: 14,
};

export function initialState(): PersistedState {
  return {
    schemaVersion: SCHEMA_VERSION,
    settings: structuredClone(DEFAULT_SETTINGS),
    q: {},
    marks: {},
    notes: {},
    reports: [],
    run: null,
    exams: {},
    games: {},
    abc: { letters: {}, best: {} },
    stats: emptyStats(),
    // listed on purpose: set() merges, so a reset must overwrite an old pet
    pet: undefined,
    lastBackupAt: undefined,
  };
}

const isObj = (v: unknown): v is object => typeof v === 'object' && v !== null && !Array.isArray(v);
/** The entries of a table that can be read: a single broken one must not keep a screen from opening for ever. */
const table = <T,>(t: Record<string, T> | undefined, good: (v: T) => boolean = isObj): Record<string, T> =>
  isObj(t) ? Object.fromEntries(Object.entries(t).filter(([, v]) => good(v))) : {};
const lists = <T,>(t: Record<string, T[]> | undefined): Record<string, T[]> => Object.fromEntries(Object.entries(table(t, Array.isArray)).map(([k, l]) => [k, l.filter(isObj)]));
const goodRun = (r: AptRun | null | undefined): r is AptRun => isObj(r) && Array.isArray(r.qids) && isObj(r.answers) && isObj(r.prefs);

/** Fills in fields added in later versions so old states and backups keep loading, and drops what cannot be read. */
export function migrate(raw: Partial<PersistedState> | null | undefined): PersistedState {
  const base = initialState();
  if (!isObj(raw)) return base;
  const days = Object.fromEntries(Object.entries(table(raw.stats?.days)).map(([k, d]) => [k, normDay(d)]));
  const settings = { ...base.settings, ...raw.settings, apt: { ...base.settings.apt, ...raw.settings?.apt } };
  if (!Object.hasOwn(TIERS, settings.goalTier)) settings.goalTier = base.settings.goalTier;
  const totalXp = raw.stats?.totalXp;
  const streak = { ...base.stats.streak, ...raw.stats?.streak };
  // once per learner: the saved records say that it was given
  if (settings.onboarded && !raw.stats?.streak?.gift) {
    streak.freezes += 1;
    streak.gift = 'new';
  }
  return {
    ...base,
    ...raw,
    schemaVersion: SCHEMA_VERSION,
    settings,
    q: table(raw.q),
    marks: { ...raw.marks },
    notes: { ...raw.notes },
    reports: Array.isArray(raw.reports) ? raw.reports.filter(isObj) : [],
    run: goodRun(raw.run) ? { ...raw.run, events: raw.run.events ?? [] } : null,
    exams: lists(raw.exams),
    games: lists(raw.games),
    abc: { letters: table(raw.abc?.letters), best: table(raw.abc?.best) },
    stats: {
      ...base.stats,
      ...raw.stats,
      totalXp: Number.isFinite(totalXp) ? totalXp! : Object.values(days).reduce((n, d) => n + dayXp(d), 0),
      days,
      streak: { ...streak, frozenDays: Array.isArray(streak.frozenDays) ? streak.frozenDays : [] },
    },
    pet: raw.pet ?? undefined,
  };
}

export interface Activity {
  module: Module;
  xp: number;
  seconds?: number;
  /** questions / rounds / letters done, and how many were right */
  n?: number;
  ok?: number;
  /** a finished session: counts as one and puts a snack on Hamchiz's tray */
  food?: string;
  /** when it happened, if it is booked later (epoch ms) */
  at?: number;
}

export interface AppStore extends PersistedState {
  hydrated: boolean;
  /** the saved records could not be read: App offers to open the app again instead of starting from zero */
  loadFailed: boolean;
  hydrate(): Promise<void>;
  setSettings(patch: Partial<Settings>): void;
  /** XP, time and counts of anything the learner did; returns what happened to the streak */
  recordActivity(a: Activity): StreakEvent[];
  /** the result of one question (record + 오답 복습 schedule); XP goes through recordActivity */
  recordQuestion(qid: string, a: Attempt): { prev?: QState; next: QState };
  toggleMark(qid: string): void;
  setNote(qid: string, text: string): void;
  addReport(r: Omit<QuestionReport, 'at'>): void;
  removeReport(qid: string, at: number): void;
  setRun(run: AptRun | null): void;
  patchRun(patch: Partial<AptRun>): void;
  addExam(id: string, r: ExamResult): void;
  addGame(id: string, r: GameResult): void;
  recordLetter(dir: AbcDir, letter: string, ok: boolean, ms: number): void;
  /** keeps the better sprint; true when it is a new best */
  recordSprint(key: string, ok: number): boolean;
  /** the notice about the given protection was read */
  closeGift(): void;
  namePet(name: string): void;
  /** the celebration of `stage` was shown */
  markPetSeen(stage: number): void;
  markBackup(): void;
  importState(raw: unknown): void;
  resetAll(): Promise<void>;
  snapshot(): PersistedState;
}

/** Said at most once a minute: the answers go on, but they are only in memory. */
const TELL_MS = 60_000;
let toldAt = -Infinity;
const saver = createSaver(400, (ok) => {
  if (ok) {
    windows?.postMessage('saved');
    toldAt = -Infinity;
  } else if (performance.now() - toldAt > TELL_MS) {
    toldAt = performance.now();
    toast('기록을 저장하지 못하고 있어요. 앱을 닫지 말고 휴대폰 저장 공간을 비워 주세요.', 6000);
  }
});
/** Other windows of the app on this device: they work on the same records. */
const windows = typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('job-hunter-state') : null;
/** the state that is being set comes from storage: it is not written back */
let loading = false;
/** the one hydrate() run of this page: StrictMode mounts twice in development */
let hydrating: Promise<void> | null = null;

const PERSISTED = ['schemaVersion', 'settings', 'q', 'marks', 'notes', 'reports', 'run', 'exams', 'games', 'abc', 'stats', 'pet', 'lastBackupAt'] as const satisfies (keyof PersistedState)[];

function pick(s: AppStore): PersistedState {
  return Object.fromEntries(PERSISTED.map((k) => [k, s[k]])) as unknown as PersistedState;
}

const omit = <T,>(o: Record<string, T>, k: string): Record<string, T> => {
  const { [k]: _, ...rest } = o;
  return rest;
};

export const useStore = create<AppStore>()((set, get) => ({
  ...initialState(),
  hydrated: false,
  loadFailed: false,

  hydrate() {
    hydrating ??= (async () => {
      try {
        const saved = migrate(await loadState());
        loading = true;
        set({ ...saved, hydrated: true });
      } catch {
        set({ loadFailed: true });
        return;
      } finally {
        loading = false;
      }
      void requestPersistence();
    })();
    return hydrating;
  },

  setSettings(patch) {
    set((s) => ({ settings: { ...s.settings, ...patch } }));
  },

  recordActivity({ module, xp, seconds = 0, n = 0, ok = 0, food, at }) {
    const today = dayKey(at);
    const s = get();
    const d = normDay(s.stats.days[today]);
    const add = (r: Record<Module, number>, v: number) => ({ ...r, [module]: r[module] + v });
    d.xp = add(d.xp, xp);
    d.seconds = add(d.seconds, Math.max(0, Math.round(seconds)));
    d.n = add(d.n, n);
    d.ok = add(d.ok, ok);
    d.goal = TIERS[s.settings.goalTier].xp;
    if (food) {
      d.sessions += 1;
      d.foods = [...d.foods, food].slice(-24);
    }
    const days: Record<DayKey, typeof d> = { ...s.stats.days, [today]: d };
    let streak = s.stats.streak;
    let events: StreakEvent[] = [];
    if (!d.qualified && d.n[module] >= QUALIFY[module]) {
      d.qualified = true;
      ({ streak, events } = touchStreak(streak, today));
    }
    set({ stats: { ...s.stats, totalXp: s.stats.totalXp + xp, days, streak } });
    return events;
  },

  closeGift() {
    set((s) => ({ stats: { ...s.stats, streak: { ...s.stats.streak, gift: 'seen' } } }));
  },

  recordQuestion(qid, a) {
    const prev = get().q[qid];
    const next = record(prev, a, dayKey(a.at));
    set((s) => ({ q: { ...s.q, [qid]: next } }));
    return { prev, next };
  },

  toggleMark(qid) {
    set((s) => ({ marks: s.marks[qid] ? omit(s.marks, qid) : { ...s.marks, [qid]: Date.now() } }));
  },

  setNote(qid, text) {
    set((s) => ({ notes: text.trim() ? { ...s.notes, [qid]: text.trim() } : omit(s.notes, qid) }));
  },

  addReport(r) {
    set((s) => ({ reports: [...s.reports, { ...r, at: Date.now() }] }));
  },

  removeReport(qid, at) {
    set((s) => ({ reports: s.reports.filter((r) => r.qid !== qid || r.at !== at) }));
  },

  setRun(run) {
    set({ run });
  },

  patchRun(patch) {
    set((s) => (s.run ? { run: { ...s.run, ...patch } } : {}));
  },

  addExam(id, r) {
    set((s) => ({ exams: { ...s.exams, [id]: [...(s.exams[id] ?? []), r].slice(-50) } }));
  },

  addGame(id, r) {
    set((s) => {
      const all = [...(s.games[id] ?? []), r];
      const same = all.filter((x) => x.mode === r.mode);
      const drop = same.length > MAX_GAME_RESULTS ? same[0] : undefined;
      return { games: { ...s.games, [id]: all.filter((x) => x !== drop) } };
    });
  },

  recordLetter(dir, letter, ok, ms) {
    set((s) => {
      const key = `${dir}:${letter}`;
      const p = s.abc.letters[key];
      // response time is smoothed over right answers only, and one long pause must not spoil it
      const t = Math.min(ms, 10_000);
      const next: LetterStat = {
        n: (p?.n ?? 0) + 1,
        ok: (p?.ok ?? 0) + (ok ? 1 : 0),
        ms: ok ? Math.round(p?.ms ? p.ms * 0.7 + t * 0.3 : t) : (p?.ms ?? 0),
        recent: nextRecent(p, ok),
        at: Date.now(),
      };
      return { abc: { ...s.abc, letters: { ...s.abc.letters, [key]: next } } };
    });
  },

  recordSprint(key, ok) {
    const best = get().abc.best[key];
    if (best && best.ok >= ok) return false;
    set((s) => ({ abc: { ...s.abc, best: { ...s.abc.best, [key]: { ok, at: Date.now() } } } }));
    return ok > 0;
  },

  namePet(name) {
    const n = cleanPetName(name);
    set((s) => ({ pet: s.pet ? { ...s.pet, name: n } : { name: n, createdAt: Date.now() } }));
  },

  markPetSeen(stage) {
    set((s) => {
      const pet = s.pet ?? { name: cleanPetName(''), createdAt: Date.now() };
      if ((pet.seenStage ?? 0) >= stage) return {};
      return { pet: { ...pet, seenStage: stage, hatchedAt: pet.hatchedAt ?? Date.now() } };
    });
  },

  markBackup() {
    set({ lastBackupAt: Date.now() });
  },

  importState(raw) {
    const file = raw as { app?: string; state?: Partial<PersistedState> } | null;
    if (file?.app !== 'job-hunter' || !file.state?.settings || !file.state.stats) throw new Error('Job Hunter 백업 파일이 아니에요.');
    set({ ...migrate(file.state), hydrated: true });
  },

  async resetAll() {
    saver.cancel();
    await clearState();
    set({ ...initialState(), hydrated: true });
  },

  snapshot() {
    return pick(get());
  },
}));

useStore.subscribe((s, prev) => {
  if (s.hydrated && !loading && PERSISTED.some((k) => s[k] !== prev[k])) saver.schedule(pick(s));
});

/** Write the current state now (after an answer or a finished session: iOS may close the app any time). False = the
 *  records are not on disk; the learner was told. Without a change since the last write there is nothing to do. */
export function persistNow(): Promise<boolean> {
  return saver.flush();
}

/** Takes over what another window has saved meanwhile. */
async function catchUp(): Promise<void> {
  if (!useStore.getState().hydrated) return;
  const newer = await loadNewer();
  if (!newer) return;
  saver.cancel();
  loading = true;
  useStore.setState(migrate(newer));
  loading = false;
}

if (typeof window !== 'undefined') {
  windows?.addEventListener('message', () => void catchUp());
  const flush = () => void saver.flush();
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => {
    flush(); // on the way back as well: somebody who was told to make room has just done it
    if (document.visibilityState === 'visible') void catchUp();
  });
}
