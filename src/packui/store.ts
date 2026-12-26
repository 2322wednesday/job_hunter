// Connection to the private repository, the list of updates and the running download. Lives outside the screens, so
// a download goes on when the learner looks at something else. The token is read from storage when it is needed and
// never put into this store.
import { get as dbGet, set as dbSet } from 'idb-keyval';
import { create } from 'zustand';
import { smallStore } from '../lib/db';
import { decodePack, isPackStart, PackError } from '../pack/format';
import { useLibrary } from '../pack/library';
import { downloadPack, forgetSource, loadSource, saveSource, type RemotePack } from '../pack/remote';
import { decodeTwins, isTwinStart, TWINS_ID } from '../pack/twins';
import { dayKey } from '../lib/dates';
import { formatBytes } from '../lib/platform';
import { GithubError, readIndex } from './github';
import { DAY, EMPTY_META, firstExpiry, HIDE_DAYS, metaOf, READS, updatesOf, type NoticeKind, type PackMeta, type Update } from './logic';
import { keepAwake } from '../lib/wakelock';

const META_KEY = 'job-hunter:packs-ui:v1';
/** a download without a single byte for this long is dead (tunnel, sleeping phone) */
const STALL = 25_000;
/** after this long without a byte the screen says that it waits for the network */
const QUIET = 4000;

export type ItemState = 'wait' | 'load' | 'save' | 'done' | 'error' | 'stopped';
export interface JobItem {
  key: string;
  title: string;
  /** 0 = unknown until the file is read */
  bytes: number;
  done: number;
  state: ItemState;
  /** no bytes are coming in right now */
  waiting?: boolean;
  error?: string;
  /** what to fetch again after an error; absent for files */
  row?: RemotePack;
  /** what a file turned out to be */
  id?: string;
}
export interface Job {
  items: JobItem[];
  running: boolean;
  /** 취소 was tapped, the current pack is still being written */
  stopping?: boolean;
}

interface PackUi {
  /** token and meta were read from storage */
  ready: boolean;
  /** connected repository "owner/name", null = not connected */
  repo: string | null;
  meta: PackMeta;
  checking: boolean;
  /** why the last check that the learner asked for failed */
  checkError: string | null;
  job: Job | null;
}
export const usePackUi = create<PackUi>()(() => ({ ready: false, repo: null, meta: EMPTY_META, checking: false, checkError: null, job: null }));
const state = usePackUi.getState;
const patch = usePackUi.setState;

function setMeta(p: Partial<PackMeta>) {
  const meta = { ...state().meta, ...p };
  patch({ meta });
  void dbSet(META_KEY, meta, smallStore).catch(() => undefined);
}

/** The stored connection; undefined = not connected. iOS drops the database connection now and then: ask twice. */
const source = () => loadSource().catch(() => loadSource());

let starting: Promise<void> | null = null;
/** Reads what is stored. Called by every screen that uses the store; the token may have been deleted by 초기화. */
export function openPackUi(): Promise<void> {
  starting ??= (async () => {
    const [src, saved] = await Promise.all([source().catch(() => null), state().ready ? undefined : dbGet<Partial<PackMeta>>(META_KEY, smallStore).catch(() => undefined)]);
    patch((s) => ({ ready: true, repo: src === null ? s.repo : (src?.repo ?? null), meta: s.ready ? s.meta : metaOf(saved) }));
  })().finally(() => (starting = null));
  return starting;
}

/** counts connections: an answer that belongs to an earlier one is dropped */
let epoch = 0;

export function currentUpdates(): Update[] {
  const { packs, twinFile } = useLibrary.getState();
  return state().repo ? updatesOf(state().meta.index, packs, state().meta.removed, twinFile) : [];
}

// ---------------------------------------------------------------- connection
/** GitHub's form is being opened from our link: the end of the new token can be worked out from it. */
export const noteLink = () => setMeta({ linkAt: Date.now() });

/** Tries the token and keeps it when the repository answers. Rejects with a message for the learner. */
export async function connect(repo: string, token: string, signal: AbortSignal): Promise<void> {
  const got = await readIndex({ repo, token }, signal);
  signal.throwIfAborted();
  try {
    await saveSource({ repo, token });
  } catch {
    throw new PackError('토큰을 이 휴대폰에 저장하지 못했어요. 앱을 다시 열고 한 번 더 시도해 주세요.');
  }
  epoch++;
  const now = Date.now();
  const { linkAt, removed, hidden } = state().meta;
  patch({ repo, checkError: null });
  setMeta({
    index: got.packs,
    checkedAt: now,
    triedDay: dayKey(now),
    reads: READS,
    problem: undefined,
    expires: firstExpiry(got.expires, linkAt, dayKey(now), now),
    linkAt: undefined,
    removed,
    hidden: { ...hidden, expiry: undefined },
  });
}

/** Deletes the token. Packs and records stay. */
export async function disconnect(): Promise<void> {
  cancelJob();
  await forgetSource();
  epoch++;
  patch({ repo: null, checkError: null });
  setMeta({ index: [], checkedAt: undefined, triedDay: undefined, problem: undefined, expires: undefined });
}

export const setExpiry = (day: string | null) => setMeta({ expires: day ? { day, sure: true } : undefined, hidden: { ...state().meta.hidden, expiry: undefined } });

// ---------------------------------------------------------------- updates
const LASTING = new Set(['token', 'permission', 'repo', 'empty']);

async function look(): Promise<void> {
  const mine = epoch;
  const src = await source();
  if (!src) return patch({ repo: null });
  try {
    const got = await readIndex(src);
    if (mine !== epoch) return;
    const now = Date.now();
    setMeta({ index: got.packs, checkedAt: now, triedDay: dayKey(now), reads: READS, problem: undefined, ...(got.expires && { expires: { day: got.expires, sure: true } }) });
  } catch (e) {
    if (mine !== epoch) return;
    if (e instanceof GithubError && e.kind !== 'offline') {
      setMeta({ triedDay: dayKey(), ...(LASTING.has(e.kind) && { problem: { kind: e.kind, text: e.message } }) });
    }
    throw e;
  }
}

let looking: Promise<void> | null = null;
const lookOnce = () => (looking ??= look().finally(() => (looking = null)));

/** 업데이트 확인 */
export async function checkNow(): Promise<void> {
  if (state().checking) return;
  patch({ checking: true, checkError: null });
  try {
    await lookOnce();
  } catch (e) {
    patch({ checkError: e instanceof PackError ? e.message : '확인하지 못했어요. 다시 시도해 주세요.' });
  } finally {
    patch({ checking: false });
  }
}

let quietAt = -Infinity;
/** Once a study day, without a word when it fails. */
export async function quietCheck(): Promise<void> {
  await openPackUi();
  const { repo, meta, job } = state();
  if (!repo || job?.running || meta.triedDay === dayKey() || !navigator.onLine || document.hidden) return;
  // no answer (tunnel): not again with every screen
  if (Date.now() - quietAt < 10 * 60_000) return;
  quietAt = Date.now();
  await lookOnce().catch(() => undefined);
}

export const hideNotice = (kind: NoticeKind) => setMeta({ hidden: { ...state().meta.hidden, [kind]: Date.now() + HIDE_DAYS * DAY } });

// ---------------------------------------------------------------- downloads
let ctrl: AbortController | null = null;

export function cancelJob() {
  if (!state().job?.running) return;
  ctrl?.abort();
  patch((s) => ({ job: s.job && { ...s.job, stopping: true } }));
}
/** Takes the finished job off the screen. */
export const closeJob = () => patch((s) => (s.job?.running ? {} : { job: null }));

function setItem(i: number, p: Partial<JobItem>) {
  patch((s) => ({ job: s.job && { ...s.job, items: s.job.items.map((x, k) => (k === i ? { ...x, ...p } : x)) } }));
}

const aborted = () => new DOMException('stopped', 'AbortError');
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

type Fetch = (item: JobItem, i: number, signal: AbortSignal) => Promise<ArrayBuffer>;

/** One pack after the other. False when a job is running already (double tap). */
async function runJob(items: JobItem[], fetchItem: Fetch): Promise<boolean> {
  if (!items.length || state().job?.running) return false;
  const mine = (ctrl = new AbortController());
  const { signal } = mine;
  patch({ job: { items, running: true } });
  const sleepAgain = keepAwake();
  try {
    for (let i = 0; i < items.length; i++) {
      if (signal.aborted) {
        setItem(i, { state: 'stopped' });
        continue;
      }
      try {
        setItem(i, { state: 'load' });
        const buf = await fetchItem(items[i], i, signal);
        if (signal.aborted) throw aborted();
        setItem(i, { state: 'save', done: buf.byteLength, bytes: buf.byteLength });
        const { id, title } = await useLibrary.getState().install(buf);
        setItem(i, { state: 'done', title });
        if (state().meta.removed.includes(id)) setMeta({ removed: state().meta.removed.filter((x) => x !== id) });
      } catch (e) {
        if (signal.aborted && !(e instanceof PackError)) {
          setItem(i, { state: 'stopped', done: 0 });
          continue;
        }
        setItem(i, { state: 'error', done: 0, error: e instanceof PackError ? e.message : '문제팩을 넣지 못했어요. 다시 시도해 주세요.' });
        // no network or no access: the others would only fail the same way
        if (e instanceof GithubError && e.kind !== 'empty' && e.kind !== 'github') mine.abort();
      }
    }
  } finally {
    sleepAgain();
    patch((s) => ({ job: s.job && { ...s.job, running: false, stopping: false } }));
  }
  return true;
}

/** Downloads one pack; a connection that goes silent counts as broken. */
async function loadOnce(row: RemotePack, i: number, signal: AbortSignal): Promise<ArrayBuffer> {
  const src = await source();
  if (!src) throw new GithubError('token', '저장소 연결이 끊겨 있어요. 다시 연결해 주세요.');
  const inner = new AbortController();
  const stop = () => inner.abort();
  signal.addEventListener('abort', stop);
  const quiet = () => setItem(i, { waiting: true });
  let timer = setTimeout(stop, STALL);
  let hush = setTimeout(quiet, QUIET);
  let shown = 0;
  try {
    return await downloadPack(
      src,
      row,
      (done) => {
        clearTimeout(timer);
        timer = setTimeout(stop, STALL);
        clearTimeout(hush);
        hush = setTimeout(quiet, QUIET);
        if (Date.now() - shown < 120) return;
        shown = Date.now();
        setItem(i, { done, waiting: false });
      },
      inner.signal,
    );
  } catch (e) {
    if (signal.aborted) throw aborted();
    if (inner.signal.aborted) throw new PackError('받는 중에 연결이 끊겼어요. 연결이 좋은 곳에서 다시 시도해 주세요.');
    throw e;
  } finally {
    clearTimeout(timer);
    clearTimeout(hush);
    signal.removeEventListener('abort', stop);
  }
}

/** Waits until the app is in front again: iOS cuts connections of an app in the background. */
const inFront = (signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const look = () => {
      if (document.hidden && !signal.aborted) return;
      document.removeEventListener('visibilitychange', look);
      signal.removeEventListener('abort', look);
      resolve();
    };
    document.addEventListener('visibilitychange', look);
    signal.addEventListener('abort', look);
    look();
  });

async function room(row: RemotePack): Promise<void> {
  const e = await navigator.storage?.estimate?.().catch(() => undefined);
  if (!e?.quota) return;
  const left = e.quota - (e.usage ?? 0);
  // the old version stays until the new one is complete
  if (left < row.bytes) throw new PackError(`저장 공간이 부족해요. ${formatBytes(row.bytes)}가 필요한데 ${formatBytes(Math.max(0, left))}만 남았어요. 휴대폰 공간을 비우고 다시 시도해 주세요.`);
}

/** What a file says it is: a pack, or the number-changed questions. */
const headOf = (buf: ArrayBuffer): { id: string; title: string; version: number } => (isTwinStart(new Uint8Array(buf)) ? decodeTwins(buf) : decodePack(buf).pack);

/** A file that is not what the list promises would be offered again for ever, or replace another book. */
function promised(buf: ArrayBuffer, row: RemotePack): ArrayBuffer {
  const { id, version } = headOf(buf);
  if (id !== row.id || version !== row.version) throw new PackError('저장소의 목록과 문제팩 파일이 서로 달라요. 컴퓨터에서 문제팩을 다시 만들어 올려 주세요.');
  return buf;
}

const fetchRemote: Fetch = async (item, i, signal) => {
  const row = item.row!;
  await room(row);
  let buf: ArrayBuffer;
  try {
    buf = await loadOnce(row, i, signal);
  } catch (e) {
    if (signal.aborted || !(e instanceof PackError)) throw e;
    // one more try. The list is read again first: it says exactly what is wrong when access is the problem, and
    // has the right file when the repository changed since the last check
    setItem(i, { done: 0, waiting: true });
    await sleep(1000);
    await inFront(signal);
    if (signal.aborted) throw aborted();
    await lookOnce();
    const now = state().meta.index.find((r) => r.id === row.id);
    if (!now) throw new PackError('이 문제팩은 이제 저장소에 없어요.');
    setItem(i, { bytes: now.bytes, row: now });
    return promised(await loadOnce(now, i, signal), now);
  }
  return promised(buf, row);
};

export const fetchPacks = (rows: RemotePack[]) =>
  runJob(
    rows.map((row) => ({ key: row.id, title: row.title, bytes: row.bytes, done: 0, state: 'wait', row })),
    fetchRemote,
  );

/** Files from the phone. `older` is asked before a newer pack is replaced by an older one. */
export function importFiles(files: File[], older: (title: string, have: number, file: number) => Promise<boolean>) {
  return runJob(
    files.map((f, i) => ({ key: `${i}:${f.name}`, title: f.name, bytes: f.size, done: 0, state: 'wait' })),
    async (_item, i) => {
      let buf: ArrayBuffer | null = null;
      try {
        // the picker offers everything: a long video must not be read into memory to find out that it is none of ours
        const start = new Uint8Array(await files[i].slice(0, 100).arrayBuffer());
        if (isPackStart(start) || isTwinStart(start)) buf = await files[i].arrayBuffer();
      } catch {
        throw new PackError('파일을 읽지 못했어요. iCloud에 있는 파일이면 파일 앱에서 먼저 내려받아 주세요.');
      }
      if (!buf) throw new PackError('Job Hunter 문제팩 파일(.jhpack)이 아니에요.');
      const { id, title, version } = headOf(buf);
      setItem(i, { id });
      const { packs, twinFile } = useLibrary.getState();
      const have = (id === TWINS_ID ? twinFile?.version : packs.find((p) => p.pack.id === id)?.pack.version) ?? 0;
      if (have > version && !(await older(title, have, version))) throw new PackError('더 새로운 버전이 이미 있어서 넣지 않았어요.');
      return buf;
    },
  );
}

/** Removes a pack from the phone; it is offered again, but no longer pushed. */
export async function removeInstalled(id: string): Promise<void> {
  await useLibrary.getState().remove(id);
  if (!state().meta.removed.includes(id)) setMeta({ removed: [...state().meta.removed, id] });
}
