// All questions on this phone, merged from the installed packs (or the built-in sample until there is one; of the
// sample, what the learner has met stays).
import { create } from 'zustand';
import type { AreaInfo, Block, Pack, Question, Quick, TypeInfo } from '../types/question';
import { useStore } from '../state/store';
import { installPack, installTwins, listPacks, loadTwins, readAsset, removePack, removeTwins, type InstalledPack, type InstalledTwins } from './storage';
import { isTwinStart, NO_TWINS, shelfOf, TWINS_ID, twinKeys, type TwinFile, type Twins } from './twins';

export const SAMPLE_ID = 'sample';

export interface LibQuestion extends Question {
  pack: string;
  area: AreaInfo;
  typeInfo: TypeInfo;
  /** the passage or table shared with its neighbours (Pack.groups) */
  shared?: Block[];
  /** the quick way to the answer, with the numbers that the question has now */
  quick?: Quick;
  /** not as printed, but with the numbers of this version (withNumbers in twins.ts) */
  twin?: number;
  /** a newer file has replaced this version */
  gone?: true;
}

export interface Library {
  packs: InstalledPack[];
  /** true while only the built-in sample is there */
  sample: boolean;
  /** merged taxonomy, in order; only types that have questions */
  areas: AreaInfo[];
  questions: Map<string, LibQuestion>;
  /** type id → question ids in printed order */
  byType: Map<string, string[]>;
  /** questions that can come with other numbers */
  twins: Twins;
  /** types that have such questions */
  twinTypes: ReadonlySet<string>;
}

/** question id → quick solution with the printed numbers */
type QuickWays = Readonly<Record<string, Quick>>;

/** Merges packs: areas and types with the same id become one (first pack's names win). */
export function buildLibrary(packs: readonly Pack[], installed: InstalledPack[] = [], twins: Twins = NO_TWINS, quick: QuickWays = {}): Library {
  const areas = new Map<string, AreaInfo>();
  for (const p of packs) {
    for (const a of p.areas) {
      const have = areas.get(a.id);
      if (!have) areas.set(a.id, { ...a, types: [...a.types] });
      else for (const t of a.types) if (!have.types.some((x) => x.id === t.id)) have.types.push(t);
    }
  }
  const typeOf = new Map<string, { area: AreaInfo; typeInfo: TypeInfo }>();
  for (const area of areas.values()) for (const typeInfo of area.types) typeOf.set(typeInfo.id, { area, typeInfo });

  const questions = new Map<string, LibQuestion>();
  const byType = new Map<string, string[]>();
  for (const p of packs) {
    for (const q of p.questions) {
      const t = typeOf.get(q.type);
      if (!t || questions.has(q.id)) continue;
      questions.set(q.id, { ...q, pack: p.id, ...t, ...(q.group && { shared: p.groups[q.group] }), ...(Object.hasOwn(quick, q.id) && { quick: quick[q.id] }) });
      const ids = byType.get(q.type);
      if (ids) ids.push(q.id);
      else byType.set(q.type, [q.id]);
    }
  }
  const used = [...areas.values()].map((a) => ({ ...a, types: a.types.filter((t) => byType.has(t.id)) })).filter((a) => a.types.length);
  const sample = packs.length === 1 && packs[0].id === SAMPLE_ID;
  // beside the books the few sample questions do not count: without the file the books have no other numbers
  const changes = (id: string) => (sample || questions.get(id)!.pack !== SAMPLE_ID) && twinKeys(twins, id).length > 0;
  const twinTypes = new Set([...byType].filter(([, ids]) => ids.some(changes)).map(([type]) => type));
  return { packs: installed, sample, areas: used, questions, byType, twins, twinTypes };
}

/** The installed packs with the sample behind them. A set may be open and answers may wait in 오답 복습 when the first
 *  pack arrives: sample questions with a record stay in the types, the others can only be opened by their id. */
export function withSample(rows: InstalledPack[], sample: Pack, met: (qid: string) => boolean, twins: Twins = NO_TWINS, quick: QuickWays = {}): Library {
  if (!rows.length) return buildLibrary([sample], [], twins, quick);
  const kept = { ...sample, questions: sample.questions.filter((q) => met(q.id)) };
  const lib = buildLibrary([...rows.map((r) => r.pack), kept], rows, twins, quick);
  for (const [id, q] of buildLibrary([sample], [], NO_TWINS, quick).questions) if (!lib.questions.has(id)) lib.questions.set(id, q);
  return lib;
}

interface LibraryStore extends Library {
  status: 'loading' | 'ready' | 'error';
  /** the file of number-changed questions and quick solutions on this phone, without its contents */
  twinFile?: { version: number; title: string; questions: number; quick: number; bytes: number; installedAt: number };
  load(): Promise<void>;
  /** a pack or the file of number-changed questions */
  install(buf: ArrayBuffer, onProgress?: (done: number, total: number) => void): Promise<{ id: string; title: string }>;
  remove(id: string): Promise<void>;
}

const EMPTY: Library = { packs: [], sample: false, areas: [], questions: new Map(), byType: new Map(), twins: NO_TWINS, twinTypes: new Set() };
const aboutTwins = ({ file, bytes, installedAt }: InstalledTwins) => ({ version: file.version, title: file.title, questions: Object.keys(file.questions).length, quick: Object.keys(file.quick ?? {}).length, bytes, installedAt });
let loading: Promise<void> | null = null;
/** After something was written: a load that is on its way may have read before that. */
async function reload(): Promise<void> {
  await loading;
  await useLibrary.getState().load();
}

/** Changed numbers that the open set, the records and the reports speak of: [question, version]. */
function numbersInUse(): [string, number][] {
  const { q, run, reports } = useStore.getState();
  const rows: [string, number | undefined][] = [...Object.entries(run?.twins ?? {}), ...Object.entries(q).map(([id, r]): [string, number | undefined] => [id, r.twin ?? r.past]), ...reports.map((r): [string, number | undefined] => [r.qid, r.twin])];
  return rows.filter((r): r is [string, number] => !!r[1]);
}

/** Other windows of the app on this device: a new version replaces the pictures they are showing, too. */
const windows = typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('job-hunter-packs') : null;

export const useLibrary = create<LibraryStore>()((set) => ({
  ...EMPTY,
  status: 'loading',
  load() {
    loading ??= (async () => {
      try {
        const [rows, changed, sample, own] = await Promise.all([
          listPacks(),
          loadTwins().catch(() => undefined), // the books can be read without it
          import('../content/sample.json'),
          import('../content/sample.twins.json'),
          useStore.getState().hydrate(),
        ]);
        const { q, marks, notes, run } = useStore.getState();
        const mine = own.default as unknown as TwinFile;
        const twins: Twins = new Map([...Object.entries(mine.questions), ...shelfOf(changed)]);
        const met = (id: string) => !!(q[id] || marks[id] || notes[id] || run?.qids.includes(id));
        set({ ...withSample(rows, sample.default as unknown as Pack, met, twins, { ...mine.quick, ...changed?.file.quick }), twinFile: changed && aboutTwins(changed), status: 'ready' });
      } catch {
        set({ status: 'error' });
      } finally {
        loading = null;
      }
    })();
    return loading;
  },
  async install(buf, onProgress) {
    if (isTwinStart(new Uint8Array(buf))) {
      await useStore.getState().hydrate();
      const { file } = await installTwins(buf, numbersInUse());
      await reload();
      windows?.postMessage('changed');
      return file;
    }
    const { pack } = await installPack(buf, onProgress, async () => {
      dropUrls();
      await reload();
      dropUrls(); // pictures asked for meanwhile are those of the old version
      windows?.postMessage('changed');
    });
    return pack;
  },
  async remove(id) {
    await (id === TWINS_ID ? removeTwins() : removePack(id));
    dropUrls();
    await reload();
    windows?.postMessage('changed');
  },
}));

windows?.addEventListener('message', () => {
  dropUrls();
  void reload().then(dropUrls);
});

// ---------------------------------------------------------------- pictures
// Object URLs of pictures. A URL lives while an <img> uses it; unused ones are kept for going back and forth
// between questions, at most IDLE_URLS, oldest out first.
const IDLE_URLS = 40;
interface Entry {
  url: Promise<string | null>;
  users: number;
}
const urls = new Map<string, Entry>();

const revoke = (e: Entry) => void e.url.then((u) => u && URL.revokeObjectURL(u));

/** After a pack changed: pictures on screen keep their URL until they go away. */
function dropUrls() {
  for (const e of urls.values()) if (!e.users) revoke(e);
  urls.clear();
}

/** Borrow the object URL of a picture (null when it is missing); call `release` when the <img> goes away. */
export function borrowAsset(packId: string, assetId: string): { url: Promise<string | null>; release(): void } {
  const key = `${packId}/${assetId}`;
  let e = urls.get(key);
  if (!e) {
    const pack = useLibrary.getState().packs.find((p) => p.pack.id === packId)?.pack;
    e = {
      users: 0,
      url: pack
        ? readAsset(pack, assetId)
            .then((buf) => (buf ? URL.createObjectURL(new Blob([buf], { type: pack.assets[assetId]?.m ?? 'image/png' })) : null))
            .catch(() => null)
        : Promise.resolve(null),
    };
    urls.set(key, e);
    // a failure is not kept: the next time the picture is asked for again
    const mine = e;
    void e.url.then((u) => !u && urls.get(key) === mine && urls.delete(key));
  }
  const entry = e;
  entry.users++;
  let done = false;
  return {
    url: entry.url,
    release() {
      if (done) return;
      done = true;
      entry.users--;
      if (entry.users) return;
      if (urls.get(key) !== entry) return revoke(entry); // the pack changed meanwhile
      urls.delete(key);
      urls.set(key, entry); // most recently used last
      let idle = [...urls.values()].filter((x) => !x.users).length;
      for (const [k, x] of urls) {
        if (idle <= IDLE_URLS) break;
        if (x.users) continue;
        urls.delete(k);
        revoke(x);
        idle--;
      }
    },
  };
}
