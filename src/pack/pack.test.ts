import 'fake-indexeddb/auto';
import { get as dbGet } from 'idb-keyval';
import { beforeEach, describe, expect, it } from 'vitest';
import sample from '../content/sample.json';
import type { Pack, Question } from '../types/question';
import { decodePack, encodePack, PackError, questionImages } from './format';
import { installPack, listPacks, readAsset, removePack } from './storage';
import { borrowAsset, buildLibrary, useLibrary, withSample } from './library';
import { useStore } from '../state/store';
import { openStore } from '../lib/db';
import { guessRepo, validRepo } from './remote';

const question = (id: string, type: string, more: Partial<Question> = {}): Question => ({
  id,
  type,
  src: { section: '시험', no: '01' },
  stem: '문제',
  choices: [{ t: '1' }, { t: '2' }],
  answer: 1,
  sol: [{ k: 'p', t: '풀이' }],
  ...more,
});
const pack = (id: string, version: number, questions: Question[], assets: Pack['assets'] = {}): Pack => ({
  format: 'jobhunter.pack.v1',
  id,
  version,
  title: id,
  short: id,
  areas: [{ id: 'su', exam: 'GSAT', name: '수리', sec: 90, types: [{ id: 'calc', name: '응용계산' }, { id: `only-${id}`, name: id }] }],
  groups: { g: [{ k: 'p', t: '공통 지문' }] },
  questions,
  assets,
});
const file = (p: Pack, bytes = new Uint8Array()) => encodePack(p, bytes).slice().buffer as ArrayBuffer;
const info = (o: number, l: number) => ({ o, l, w: 1, h: 1, m: 'image/png' });

describe('container', () => {
  it('round-trips the questions and the pictures', () => {
    const { pack: p, asset } = decodePack(file(pack('a', 1, [question('a-1', 'calc', { stem: '한글 문제' })], { x: info(0, 2), y: info(2, 3) }), new Uint8Array([1, 2, 3, 4, 5])));
    expect(p.questions[0].stem).toBe('한글 문제');
    expect([...new Uint8Array(asset('y')!)]).toEqual([3, 4, 5]);
    expect(asset('nope')).toBeUndefined();
  });
  it('refuses other files, cut files and newer formats', () => {
    const good = file(pack('a', 1, [], { x: info(0, 4) }), new Uint8Array(4));
    expect(() => decodePack(new ArrayBuffer(3))).toThrow(PackError);
    expect(() => decodePack(new TextEncoder().encode('{"hello":"world"}').buffer as ArrayBuffer)).toThrow(/jhpack/);
    expect(() => decodePack(good.slice(0, good.byteLength - 1))).toThrow(/잘렸/);
    expect(() => decodePack(file({ ...pack('a', 1, []), format: 'jobhunter.pack.v9' as Pack['format'] }))).toThrow(/업데이트/);
  });
  it('says "newer app" whatever the rest of a newer format looks like', () => {
    expect(() => decodePack(file({ format: 'jobhunter.pack.v2', id: 'a', data: 1 } as unknown as Pack))).toThrow(/업데이트/);
  });
  it('refuses a pack that the library could not read', () => {
    const p = pack('a', 1, [question('a-1', 'calc')], { x: info(0, 0) });
    expect(() => decodePack(file(p))).not.toThrow();
    expect(() => decodePack(file(sample as unknown as Pack))).not.toThrow();
    const bad: Partial<Record<keyof Pack, unknown>>[] = [
      { title: undefined },
      { version: undefined },
      { areas: [{ id: 'su', exam: 'GSAT', name: '수리', sec: 90 }] },
      { questions: [null] },
      { questions: [{ id: 'a-1', type: 'calc' }] },
      { assets: { x: { w: 1 } } },
    ];
    for (const b of bad) expect(() => decodePack(file({ ...p, ...b } as Pack)), JSON.stringify(b)).toThrow(/깨졌/);
  });
  it('lists every picture of a question', () => {
    const q = question('a-1', 'calc', { body: [{ k: 'box', b: [{ k: 'img', id: 'i1', alt: '' }] }], choices: [{ img: 'i2', alt: '' }, { t: 'x' }], scan: ['s1'], solScan: ['s2'] });
    expect(questionImages(q)).toEqual(['i1', 'i2', 's1', 's2']);
  });
});

describe('installed packs', () => {
  beforeEach(async () => {
    for (const p of await listPacks()) await removePack(p.pack.id);
  });
  it('replaces an older version together with its pictures', async () => {
    await installPack(file(pack('a', 1, [question('a-1', 'calc')], { old: info(0, 1) }), new Uint8Array([1])));
    await installPack(file(pack('a', 2, [question('a-1', 'calc'), question('a-2', 'calc')], { fresh: info(0, 1) }), new Uint8Array([2])));
    const [row] = await listPacks();
    expect(row.pack.questions).toHaveLength(2);
    expect(await readAsset(row.pack, 'fresh')).toBeDefined();
    expect(await readAsset({ id: 'a', version: 1 }, 'old')).toBeUndefined();
  });
  it('an install that fails half way gives its space back and keeps the old version', async () => {
    await installPack(file(pack('a', 1, [question('a-1', 'calc')], { old: info(0, 1) }), new Uint8Array([1])));
    const many = Object.fromEntries(Array.from({ length: 130 }, (_, i) => [`n${i}`, info(0, 1)]));
    const put = IDBObjectStore.prototype.put;
    let n = 0;
    IDBObjectStore.prototype.put = function (...a: Parameters<typeof put>) {
      if (++n > 125) throw new DOMException('full', 'QuotaExceededError');
      return put.apply(this, a);
    };
    await expect(installPack(file(pack('a', 2, [question('a-1', 'calc')], many), new Uint8Array([2])))).rejects.toThrow(/공간/);
    IDBObjectStore.prototype.put = put;
    expect((await listPacks())[0].pack.version).toBe(1);
    expect(await readAsset({ id: 'a', version: 1 }, 'old')).toBeDefined();
    expect(await readAsset({ id: 'a', version: 2 }, 'n0')).toBeUndefined();
  });
  it('keeps the old pictures until the screens know the new version', async () => {
    const lib = useLibrary.getState();
    await lib.install(file(pack('a', 1, [question('a-1', 'calc')], { old: info(0, 1) }), new Uint8Array([1])));
    const seen: boolean[] = [];
    const stop = useLibrary.subscribe(() => void readAsset({ id: 'a', version: 1 }, 'old').then((b) => seen.push(!!b)));
    await lib.install(file(pack('a', 2, [question('a-1', 'calc')], { fresh: info(0, 1) }), new Uint8Array([2])));
    stop();
    expect(seen).toEqual([true]);
    expect(await readAsset({ id: 'a', version: 1 }, 'old')).toBeUndefined();
  });
  it('survives a connection that iOS closed without telling', async () => {
    await installPack(file(pack('a', 1, [question('a-1', 'calc')])));
    const open = new Set<IDBDatabase>();
    const { transaction } = IDBDatabase.prototype;
    IDBDatabase.prototype.transaction = function (...a: Parameters<typeof transaction>) {
      open.add(this);
      return transaction.apply(this, a);
    };
    await listPacks();
    IDBDatabase.prototype.transaction = transaction;
    expect(open.size).toBe(1);
    for (const db of open) db.close();
    expect(await Promise.all([listPacks(), listPacks()])).toMatchObject([[{ bytes: expect.any(Number) }], [{}]]);
    await expect(dbGet('x', openStore('job-hunter-packs', 'not there'))).rejects.toThrow();
  });
  it('a broken file leaves the installed pack alone', async () => {
    await installPack(file(pack('a', 1, [question('a-1', 'calc')])));
    await expect(installPack(new ArrayBuffer(10))).rejects.toThrow(PackError);
    expect(await listPacks()).toHaveLength(1);
  });
});

describe('pictures on screen', () => {
  it('keep their URL however many there are; unused ones are given back', async () => {
    const ids = Array.from({ length: 100 }, (_, i) => `p${i}`);
    await useLibrary.getState().install(file(pack('a', 1, [question('a-1', 'calc')], Object.fromEntries(ids.map((id) => [id, info(0, 1)]))), new Uint8Array([1])));
    const live = new Set<string>();
    let n = 0;
    URL.createObjectURL = () => {
      const u = `blob:${n++}`;
      live.add(u);
      return u;
    };
    URL.revokeObjectURL = (u) => void live.delete(u);
    const shown = ids.map((id) => borrowAsset('a', id));
    const all = await Promise.all(shown.map((s) => s.url));
    expect(all.every((u) => u && live.has(u))).toBe(true);
    shown.forEach((s) => s.release());
    await new Promise((r) => setTimeout(r));
    expect(live.size).toBe(40);
    expect(await borrowAsset('a', 'nope').url).toBeNull();
    // a picture that could not be read is read again the next time
    const { get } = IDBObjectStore.prototype;
    IDBObjectStore.prototype.get = () => {
      throw new DOMException('gone', 'AbortError');
    };
    expect(await borrowAsset('a', 'p0').url).toBeNull();
    IDBObjectStore.prototype.get = get;
    expect(await borrowAsset('a', 'p0').url).not.toBeNull();
  });
});

describe('library', () => {
  it('merges packs by area and type and keeps printed order', () => {
    const lib = buildLibrary([pack('a', 1, [question('a-1', 'calc'), question('a-2', 'calc', { group: 'g' })]), pack('b', 1, [question('b-1', 'calc'), question('b-2', 'only-b'), question('b-3', 'unknown')])]);
    expect(lib.byType.get('calc')).toEqual(['a-1', 'a-2', 'b-1']);
    expect(lib.areas[0].types.map((t) => t.id)).toEqual(['calc', 'only-b']);
    expect(lib.questions.get('a-2')?.shared).toHaveLength(1);
    expect(lib.questions.has('b-3')).toBe(false);
    expect(lib.sample).toBe(false);
  });
  it('keeps what the learner met of the sample when the first pack arrives', async () => {
    const some = pack('sample', 1, [question('s-1', 'calc'), question('s-2', 'calc')]);
    expect(withSample([], some, () => false)).toMatchObject({ sample: true, packs: [] });
    // other numbers of the sample say nothing about the books
    const twins = new Map([['s-1', [{ t: '', rows: [[5, 1, 0]] as [number, number, number][] }]]]);
    expect(withSample([], some, () => false, twins).twinTypes.size).toBe(1);
    expect(withSample([{ pack: pack('a', 1, [question('a-1', 'calc')]), installedAt: 0, bytes: 1 }], some, () => true, twins).twinTypes.size).toBe(0);
    const lib = withSample([{ pack: pack('a', 1, [question('a-1', 'calc')]), installedAt: 0, bytes: 1 }], some, (id) => id === 's-1');
    expect(lib.sample).toBe(false);
    expect(lib.byType.get('calc')).toEqual(['a-1', 's-1']);
    expect(lib.questions.has('s-2')).toBe(true);

    const id = sample.questions[0].id;
    useStore.getState().recordQuestion(id, { ok: false, pick: 1, sec: 9, at: Date.now() });
    await useLibrary.getState().install(file(pack('b', 1, [question('b-1', 'calc')])));
    expect(useLibrary.getState().byType.get(sample.questions[0].type)).toContain(id);
  });
});

describe('source settings', () => {
  it('suggests the data repository next to the app and checks what is typed', () => {
    expect(guessRepo({ hostname: 'me.github.io', pathname: '/job_hunter/' })).toBe('me/job_hunter_data');
    expect(guessRepo({ hostname: 'localhost', pathname: '/' })).toBe('');
    expect(validRepo('me/job_hunter_data')).toBe(true);
    expect(validRepo('https://github.com/me/x')).toBe(false);
  });
});
