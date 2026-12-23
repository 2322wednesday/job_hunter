// All questions on this phone, merged from the installed packs (or the built-in sample until there is one; of the
// sample, what the learner has met stays).
import { create } from 'zustand';
import type { AreaInfo, Block, Pack, Question, TypeInfo } from '../types/question';
import { useStore } from '../state/store';
import { installPack, listPacks, readAsset, removePack, type InstalledPack } from './storage';

export const SAMPLE_ID = 'sample';

export interface LibQuestion extends Question {
  pack: string;
  area: AreaInfo;
  typeInfo: TypeInfo;
  /** the passage or table shared with its neighbours (Pack.groups) */
  shared?: Block[];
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
}

/** Merges packs: areas and types with the same id become one (first pack's names win). */
export function buildLibrary(packs: readonly Pack[], installed: InstalledPack[] = []): Library {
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
      questions.set(q.id, { ...q, pack: p.id, ...t, ...(q.group && { shared: p.groups[q.group] }) });
      const ids = byType.get(q.type);
      if (ids) ids.push(q.id);
      else byType.set(q.type, [q.id]);
    }
  }
  const used = [...areas.values()].map((a) => ({ ...a, types: a.types.filter((t) => byType.has(t.id)) })).filter((a) => a.types.length);
  return { packs: installed, sample: packs.length === 1 && packs[0].id === SAMPLE_ID, areas: used, questions, byType };
}

/** The installed packs with the sample behind them. A set may be open and answers may wait in 오답 복습 when the first
 *  pack arrives: sample questions with a record stay in the types, the others can only be opened by their id. */
export function withSample(rows: InstalledPack[], sample: Pack, met: (qid: string) => boolean): Library {
  if (!rows.length) return buildLibrary([sample]);
  const kept = { ...sample, questions: sample.questions.filter((q) => met(q.id)) };
  const lib = buildLibrary([...rows.map((r) => r.pack), kept], rows);
  for (const [id, q] of buildLibrary([sample]).questions) if (!lib.questions.has(id)) lib.questions.set(id, q);
  return lib;
}

interface LibraryStore extends Library {
  status: 'loading' | 'ready' | 'error';
  load(): Promise<void>;
  install(buf: ArrayBuffer, onProgress?: (done: number, total: number) => void): Promise<InstalledPack>;
  remove(id: string): Promise<void>;
}

const EMPTY: Library = { packs: [], sample: false, areas: [], questions: new Map(), byType: new Map() };
let loading: Promise<void> | null = null;

/** Other windows of the app on this device: a new version replaces the pictures they are showing, too. */
const windows = typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('job-hunter-packs') : null;

export const useLibrary = create<LibraryStore>()((set, get) => ({
  ...EMPTY,
  status: 'loading',
  load() {
    loading ??= (async () => {
      try {
        const [rows, sample] = await Promise.all([listPacks(), import('../content/sample.json'), useStore.getState().hydrate()]);
        const { q, marks, notes, run } = useStore.getState();
        set({ ...withSample(rows, sample.default as unknown as Pack, (id) => !!(q[id] || marks[id] || notes[id] || run?.qids.includes(id))), status: 'ready' });
      } catch {
        set({ status: 'error' });
      } finally {
        loading = null;
      }
    })();
    return loading;
  },
  async install(buf, onProgress) {
    return installPack(buf, onProgress, async () => {
      dropUrls();
      await get().load();
      dropUrls(); // pictures asked for meanwhile are those of the old version
      windows?.postMessage('changed');
    });
  },
  async remove(id) {
    await removePack(id);
    dropUrls();
    await get().load();
    windows?.postMessage('changed');
  },
}));

windows?.addEventListener('message', () => {
  dropUrls();
  void useLibrary.getState().load().then(dropUrls);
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
