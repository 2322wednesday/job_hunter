// What the pack screens decide, without DOM or storage.
import type { RemotePack } from '../pack/remote';
import type { InstalledPack } from '../pack/storage';
import { TWINS_ID } from '../pack/twins';
import type { DayKey } from '../types/state';
import { addDays, diffDays } from '../lib/dates';
import { TOKEN_DAYS, type FailKind } from './github';

export const DAY = 86_400_000;
/** remind of the end of the token this many days before */
export const EXPIRY_NOTICE = 14;
export const HIDE_DAYS = 7;

export type NoticeKind = 'job' | 'problem' | 'expiry' | 'update' | 'sample';

/** Kept beside the token on this phone (never in the app state, so never in a backup). No secrets in it. */
export interface PackMeta {
  /** last list the repository gave us, and when */
  index: RemotePack[];
  checkedAt?: number;
  /** last try of the quiet daily check that got an answer */
  triedDay?: DayKey;
  /** how much the app that read the list understands of it (READS) */
  reads?: number;
  /** the repository refused us; stays until a check works again */
  problem?: { kind: FailKind; text: string };
  /** last day of the token; `sure` = GitHub or the learner said so, otherwise worked out from our link */
  expires?: { day: DayKey; sure: boolean };
  /** when GitHub's form was opened from here */
  linkAt?: number;
  /** packs the learner removed: offered, but not pushed */
  removed: string[];
  /** notice kind → hidden until (epoch ms) */
  hidden: Partial<Record<NoticeKind, number>>;
}
export const EMPTY_META: PackMeta = { index: [], removed: [], hidden: {} };

/** To be raised when the list says something that an older app leaves out. 2: the number-changed questions. */
export const READS = 2;
/** What was stored. A list that an older app has read is read again, today, too: the learner updates the app in the
 *  morning, after it has made its daily check. */
export const metaOf = (saved: Partial<PackMeta> | undefined): PackMeta => ({ ...EMPTY_META, ...saved, ...(saved?.reads !== READS && { checkedAt: undefined, triedDay: undefined }) });

export interface Update {
  row: RemotePack;
  /** version on the phone; absent = new */
  from?: number;
  /** it was here and the learner removed it */
  removed: boolean;
}

/** Files in the repository that are not on this phone, or only in an older version. `twins` = the file of
 *  number-changed questions that is here. */
export function updatesOf(index: RemotePack[], installed: InstalledPack[], removed: string[], twins?: { version: number }): Update[] {
  return index.flatMap((row): Update[] => {
    const have = isTwins(row) ? twins?.version : installed.find((p) => p.pack.id === row.id)?.pack.version;
    if (have !== undefined) return row.version > have ? [{ row, from: have, removed: false }] : [];
    return [{ row, removed: removed.includes(row.id) }];
  });
}

export const isTwins = (row: { id?: string }): boolean => row.id === TWINS_ID;

/** The end of a new token: what GitHub says, else a year from the day the filled-in form was opened. */
export function firstExpiry(header: string | undefined, linkAt: number | undefined, today: DayKey, now: number): PackMeta['expires'] {
  if (header) return { day: header, sure: true };
  if (linkAt && now - linkAt < DAY) return { day: addDays(today, TOKEN_DAYS), sure: false };
  return undefined;
}

export interface NoticeInput {
  sample: boolean;
  connected: boolean;
  meta: PackMeta;
  updates: Update[];
  job?: { done: number; n: number };
  today: DayKey;
  now: number;
}
export interface Notice {
  kind: NoticeKind;
  text: string;
  /** may be hidden for a week */
  hide: boolean;
}

export function expiryText(day: DayKey, today: DayKey): string {
  const left = diffDays(today, day);
  if (left < 0) return '토큰 만료일이 지났어요';
  return left === 0 ? '토큰이 오늘 만료돼요' : `토큰이 ${left}일 뒤에 만료돼요`;
}

/** The one line for 오늘 and 인적성: the first thing that matters, or nothing. */
export function noticeOf({ sample, connected, meta, updates, job, today, now }: NoticeInput): Notice | null {
  if (job) return { kind: 'job', text: `문제팩 받는 중 · ${job.n}개 중 ${job.done}개 완료`, hide: false };
  const list: Notice[] = [];
  if (connected) {
    if (meta.problem) return { kind: 'problem', text: meta.problem.kind === 'token' ? '토큰을 새로 만들어야 해요' : '문제팩 저장소가 안 열려요 · 확인하기', hide: false };
    if (meta.expires && diffDays(today, meta.expires.day) <= EXPIRY_NOTICE) list.push({ kind: 'expiry', text: expiryText(meta.expires.day, today), hide: true });
    const wanted = updates.filter((u) => !u.removed);
    const fresh = wanted.filter((u) => u.from === undefined).length;
    const text = wanted.every((u) => isTwins(u.row)) ? `속산 풀이와 숫자 바꾼 문제${fresh ? '를 받을 수 있어요' : '가 새로 나왔어요'}` : fresh === wanted.length ? `새 문제팩 ${fresh}개가 있어요` : `문제팩 ${wanted.length}개를 새로 받을 수 있어요`;
    if (wanted.length) list.push({ kind: 'update', text, hide: true });
  }
  if (sample) list.push({ kind: 'sample', text: '맛보기 문제뿐이에요 · 문제팩 받기', hide: true });
  return list.find((x) => !(now < (meta.hidden[x.kind] ?? 0))) ?? null;
}

// ---------------------------------------------------------------- words
const part = (t: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', ...o }).format(t);
const date = (t: number) => part(t, { year: 'numeric', month: 'long', day: 'numeric' });

/** "오늘 오전 10:17" · "12월 3일" · "2025년 12월 3일" */
export function whenKo(t: number, now: number): string {
  if (date(t) === date(now)) return `오늘 ${part(t, { hour: 'numeric', minute: '2-digit' })}`;
  return part(t, { year: 'numeric' }) === part(now, { year: 'numeric' }) ? part(t, { month: 'long', day: 'numeric' }) : date(t);
}

/** "2027-12-23" → "2027년 12월 23일" */
export const dayKo = (day: DayKey): string => {
  const [y, m, d] = day.split('-').map(Number);
  return `${y}년 ${m}월 ${d}일`;
};

/** Progress of one pack, always in MB so that the unit does not jump: "0.3 / 1.2 MB" */
export const mbOf = (done: number, total: number): string => {
  const mb = (n: number) => (n / 1024 ** 2).toFixed(1);
  return `${mb(Math.min(done, total))} / ${mb(total)} MB`;
};

export const realDay = (s: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
