// Backup file (pure): one JSON with the learner's records. Question packs and the access to the pack repository are
// not in it; the file only names the packs, so that the learner knows what to put back.
import type { DayKey, PersistedState } from '../types/state';
import type { InstalledPack } from '../pack/storage';
import { dayKey, diffDays } from '../lib/dates';
import { dayXp, TIERS } from '../lib/gamify';
import { inReview } from '../lib/review';
import { playsOf } from './stats';

export const BACKUP_APP = 'job-hunter';
/** a real backup is far below this; a question pack is not */
export const MAX_BYTES = 20 * 1024 * 1024;

export interface BackupPack {
  id: string;
  version: number;
  title: string;
}

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: string;
  exportedAt: string;
  packs: BackupPack[];
  state: PersistedState;
}

/** Date in Korea: "20261222" */
function stamp(now: number): string {
  return new Date(now + 9 * 3_600_000).toISOString().slice(0, 10).replaceAll('-', '');
}

export function buildBackup(state: PersistedState, packs: readonly Pick<InstalledPack, 'pack'>[], version: string, now = Date.now()): { json: string; fileName: string } {
  const file: BackupFile = {
    app: BACKUP_APP,
    version,
    exportedAt: new Date(now).toISOString(),
    packs: packs.map(({ pack }) => ({ id: pack.id, version: pack.version, title: pack.title })),
    state,
  };
  return { json: JSON.stringify(file), fileName: `job-hunter-backup-${stamp(now)}.json` };
}

/** The numbers shown side by side before anything is overwritten. */
export interface Numbers {
  xp: number;
  days: number;
  questions: number;
  wrong: number;
  games: number;
  notes: number;
}

export function numbersOf(s: Pick<PersistedState, 'stats' | 'q' | 'games' | 'notes'>): Numbers {
  return {
    xp: s.stats.totalXp ?? 0,
    days: Object.values(s.stats.days ?? {}).filter((d) => d?.qualified).length,
    questions: Object.keys(s.q ?? {}).length,
    wrong: Object.values(s.q ?? {}).filter(inReview).length,
    games: playsOf(s.games ?? {}, s.stats.days ?? {}),
    notes: Object.keys(s.notes ?? {}).length,
  };
}

export type ParsedBackup =
  | { ok: true; /** for store.importState */ raw: { app: string; state: PersistedState }; at: number | null; packs: BackupPack[]; numbers: Numbers }
  | { ok: false; error: string };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const objOrNone = (v: unknown) => v === undefined || isObj(v);
const listOrNone = (v: unknown) => v === undefined || Array.isArray(v);
const goodStreak = (v: unknown) => isObj(v) && listOrNone(v.frozenDays) && (v.lastDay == null || typeof v.lastDay === 'string');
const fail = (error: string): ParsedBackup => ({ ok: false, error });

/** Everything around the outermost braces goes: a pasted note, a code fence, a byte order mark. */
function jsonIn(text: string): string {
  const a = text.indexOf('{');
  const b = text.lastIndexOf('}');
  return a >= 0 && b > a ? text.slice(a, b + 1) : '';
}

/** Checks a chosen or pasted backup. Nothing is changed here. */
export function parseBackup(text: string, schema: number): ParsedBackup {
  if (text.startsWith('JHPK1')) return fail('이 파일은 문제팩이에요. 나 › 문제팩에서 넣어 주세요.');
  if (!text.trim()) return fail('내용이 비어 있어요.');
  let data: unknown;
  try {
    data = JSON.parse(jsonIn(text));
  } catch {
    return fail('백업 내용을 읽을 수 없어요. 중간에 잘리지 않았는지 확인해 주세요.');
  }
  if (!isObj(data) || data.app !== BACKUP_APP) return fail('Job Hunter 백업이 아니에요.');
  const s = data.state;
  // first of all: the shape of a newer format may look broken to this version
  if (isObj(s) && Number(s.schemaVersion) > schema) return fail('더 새로운 앱에서 만든 백업이에요. 앱을 업데이트한 뒤 불러와 주세요.');
  const good =
    isObj(s) &&
    isObj(s.settings) &&
    (s.settings.goalTier === undefined || String(s.settings.goalTier) in TIERS) &&
    isObj(s.stats) &&
    isObj(s.stats.days) &&
    Object.values(s.stats.days).every((d) => isObj(d) && listOrNone(d.foods)) &&
    typeof s.stats.totalXp === 'number' &&
    (s.stats.streak === undefined || goodStreak(s.stats.streak)) &&
    [s.q, s.marks, s.notes, s.exams, s.games, s.abc].every(objOrNone) &&
    Object.values((s.q ?? {}) as Obj).every(isObj) &&
    [...Object.values((s.games ?? {}) as Obj), ...Object.values((s.exams ?? {}) as Obj), s.reports ?? []].every((x) => Array.isArray(x) && x.every(isObj)) &&
    (!isObj(s.abc) || (objOrNone(s.abc.letters) && Object.values((s.abc.letters ?? {}) as Obj).every(isObj))) &&
    (s.run == null || (isObj(s.run) && Array.isArray(s.run.qids) && isObj(s.run.answers) && isObj(s.run.prefs)));
  if (!good) return fail('백업 내용이 깨져 있어요. 다른 백업 파일을 골라 주세요.');
  const state = s as unknown as PersistedState;
  const t = Date.parse(String(data.exportedAt));
  const at = Number.isNaN(t) ? null : t;
  return {
    ok: true,
    // the restored records are exactly what is safe in the file
    raw: { app: BACKUP_APP, state: { ...state, lastBackupAt: at ?? state.lastBackupAt } },
    at,
    packs: (Array.isArray(data.packs) ? data.packs : []).filter((p): p is BackupPack => isObj(p) && typeof p.id === 'string' && typeof p.title === 'string'),
    numbers: numbersOf(state),
  };
}

/** Study days on this phone after the backup was made: a restore throws them away, however small they are. */
export const daysAfter = (days: PersistedState['stats']['days'], at: number | null): number =>
  at === null ? 0 : Object.entries(days).filter(([k, d]) => (d.qualified || dayXp(d) > 0) && diffDays(dayKey(at), k) > 0).length;

/** Packs that the backup's records belong to and that are not on this phone. */
export const missingPacks = (packs: readonly BackupPack[], installed: readonly Pick<InstalledPack, 'pack'>[]): BackupPack[] =>
  packs.filter((p) => !installed.some((x) => x.pack.id === p.id));

/** Due when there are records and the last backup (or the first study day) is long enough ago. */
export function backupReminder(s: Pick<PersistedState, 'settings' | 'stats' | 'lastBackupAt'>, today: DayKey): { days: number | null } | null {
  const every = s.settings.backupRemindDays;
  if (!(every > 0) || !(s.stats.totalXp > 0)) return null;
  if (s.lastBackupAt) {
    const days = diffDays(dayKey(s.lastBackupAt), today);
    return days >= every ? { days } : null;
  }
  const first = Object.keys(s.stats.days).sort()[0];
  return first && diffDays(first, today) >= every ? { days: null } : null;
}
