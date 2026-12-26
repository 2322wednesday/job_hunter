import 'fake-indexeddb/auto';
import { get as dbGet, set as dbSet } from 'idb-keyval';
import { smallStore } from '../lib/db';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakePack, many } from '../test/fixtures';
import { encodePack } from '../pack/format';
import { useLibrary } from '../pack/library';
import { record } from '../lib/review';
import { loadSource, type RemotePack } from '../pack/remote';
import { listPacks, loadTwins, removePack, removeTwins } from '../pack/storage';
import { packTwins, TWINS_ID, twinKeys, withNumbers, type TwinFile } from '../pack/twins';
import { initialState, useStore } from '../state/store';
import { EMPTY_META } from './logic';
import { cancelJob, checkNow, closeJob, connect, currentUpdates, disconnect, fetchPacks, importFiles, openPackUi, quietCheck, removeInstalled, usePackUi } from './store';

const TOKEN = 'github_pat_SECRETSECRETSECRETSECRET';
const file = (id: string, version = 1) => encodePack({ ...fakePack(many(2, {}, id), id), version, title: `책 ${id}` }, new Uint8Array()).slice();
const row = (id: string, version = 1): RemotePack => ({ id, version, title: `책 ${id}`, file: `packs/${id}.jhpack`, bytes: file(id, version).length, sha256: '', questions: 2 });
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers });
const index = (rows: RemotePack[], headers = {}) => json({ format: 'jobhunter.index.v1', packs: rows }, 200, headers);

const form = packTwins([{ key: 5, answer: 1, text: { stem: '숫자 5', choices: ['1', '2'], sol: [] } }]);
const twins = (version = 1): TwinFile => ({ format: 'jobhunter.twins.v1', id: TWINS_ID, version, title: '숫자 바꾼 문제', questions: { 'a-01': form } });
const twinBytes = (version = 1) => new TextEncoder().encode(JSON.stringify(twins(version)));
const twinRow = (version = 1): RemotePack => ({ id: TWINS_ID, version, title: '숫자 바꾼 문제', file: 'packs/twins.json', bytes: twinBytes(version).length, sha256: '', questions: 1 });

let answer: (path: string, signal: AbortSignal) => Response | Promise<Response>;
const calls: string[] = [];
const job = () => usePackUi.getState().job!;
const states = () => job().items.map((i) => i.state);
const go = () => connect('me/data', TOKEN, new AbortController().signal);

beforeEach(async () => {
  for (const p of await listPacks()) await removePack(p.pack.id);
  await removeTwins();
  await useLibrary.getState().load();
  await openPackUi();
  await disconnect();
  closeJob();
  usePackUi.setState({ meta: EMPTY_META, checkError: null });
  calls.length = 0;
  vi.stubGlobal('fetch', async (url: string, o: RequestInit) => {
    calls.push(url);
    expect(url).not.toContain(TOKEN);
    expect((o.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`);
    return answer(new URL(url).pathname, o.signal!);
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('connecting', () => {
  it('keeps the token and the list, and tells the end of the token', async () => {
    answer = () => index([row('a')], { 'github-authentication-token-expiration': '2027-03-01 00:00:00 UTC' });
    await go();
    expect(await loadSource()).toEqual({ repo: 'me/data', token: TOKEN });
    expect(usePackUi.getState().repo).toBe('me/data');
    expect(usePackUi.getState().meta.expires).toEqual({ day: '2027-03-01', sure: true });
    expect(currentUpdates()).toHaveLength(1);
    expect(JSON.stringify(usePackUi.getState())).not.toContain('SECRET');
    expect(JSON.stringify(await dbGet('job-hunter:packs-ui:v1'))).not.toContain('SECRET');
  });

  it.each<[string, typeof answer, RegExp]>([
    ['401', () => json({}, 401), /받지 않아요/],
    ['403 without Contents', () => json({ message: 'Resource not accessible by personal access token' }, 403), /Contents를 Read-only/],
    ['rate limit', () => json({ message: 'API rate limit exceeded' }, 403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1800000000' }), /너무 자주.*이후에/],
    ['repository not visible', (p) => (p === '/user' ? json({ login: 'me' }) : json({}, 404)), /me\/data 저장소가 보이지 않아요/],
    ['token of another account', (p) => (p === '/user' ? json({ login: 'you' }) : json({}, 404)), /you 계정의 토큰/],
    ['no index.json', (p) => (p.includes('contents') ? json({}, 404) : json({})), /저장소는 찾았지만/],
    ['something else in index.json', () => json([1, 2]), /index\.json/],
    ['a newer index.json', () => json({ format: 'jobhunter.index.v2', packs: [] }), /더 새로운 앱/],
    ['the login page of a Wi-Fi', () => new Response('<html>', { headers: { 'content-type': 'text/html' } }), /와이파이/],
    ['the login page of a Wi-Fi with 403', () => new Response('<html>', { status: 403, headers: { 'content-type': 'text/html' } }), /와이파이/],
    ['offline', () => Promise.reject(new TypeError('Failed to fetch')), /인터넷/],
    ['GitHub is down', () => json({}, 502), /502/],
  ])('explains %s and keeps nothing', async (_name, a, text) => {
    answer = a;
    const e = await go().then(
      () => null,
      (x: Error) => x,
    );
    expect(e?.message).toMatch(text);
    expect(e?.message).not.toContain('SECRET');
    expect(await loadSource()).toBeUndefined();
    expect(usePackUi.getState().repo).toBeNull();
  });

  it.each<[string, typeof answer]>([
    ['without a file', (p) => (p.includes('contents') ? json({ message: 'This repository is empty.' }, 404) : json({}))],
    ['without a file (409)', () => json({ message: 'Git Repository is empty.' }, 409)],
    ['without index.json', (p) => (p.endsWith('index.json') ? json({ message: 'Not Found' }, 404) : json([]))],
  ])('keeps the token of a repository %s: GitHub shows it only once', async (_name, a) => {
    answer = a;
    await go();
    expect((await loadSource())?.token).toBe(TOKEN);
    expect(currentUpdates()).toEqual([]);
    answer = () => index([row('a')]);
    await checkNow();
    expect(currentUpdates()).toHaveLength(1);
  });

  it('forgets the token but not the packs', async () => {
    answer = (p) => (p.endsWith('index.json') ? index([row('a')]) : new Response(file('a')));
    await go();
    await fetchPacks([row('a')]);
    await disconnect();
    expect(await loadSource()).toBeUndefined();
    expect(useLibrary.getState().packs).toHaveLength(1);
  });
});

describe('updates', () => {
  it('finds a newer version and installs it over the old one', async () => {
    let v = 1;
    answer = (p) => (p.endsWith('index.json') ? index([row('a', v)]) : new Response(file('a', v)));
    await go();
    await fetchPacks([row('a')]);
    expect(currentUpdates()).toEqual([]);
    v = 2;
    await checkNow();
    expect(currentUpdates()).toMatchObject([{ from: 1, row: { version: 2 } }]);
    await fetchPacks(currentUpdates().map((u) => u.row));
    expect(useLibrary.getState().packs.map((p) => p.pack.version)).toEqual([2]);
  });

  it('looks by itself once a day, and marks a refused token until a check works', async () => {
    answer = () => index([]);
    await go();
    calls.length = 0;
    await quietCheck();
    expect(calls).toHaveLength(0);
    usePackUi.setState((s) => ({ meta: { ...s.meta, triedDay: '2020-01-01' } }));
    answer = () => json({}, 401);
    await quietCheck();
    await quietCheck();
    expect(calls).toHaveLength(1);
    expect(usePackUi.getState().meta.problem?.kind).toBe('token');
    expect(usePackUi.getState().repo).toBe('me/data');
    answer = () => index([]);
    await checkNow();
    expect(usePackUi.getState().meta.problem).toBeUndefined();
  });

  it('reads a list again on the same day when an older app has read it', async () => {
    const KEY = 'job-hunter:packs-ui:v1';
    answer = () => index([row('a')]);
    await go();
    const { reads, ...older } = usePackUi.getState().meta;
    expect(await dbGet(KEY, smallStore)).toMatchObject({ reads, triedDay: older.triedDay });
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 1000 });
    const restart = async () => {
      vi.setSystemTime(Date.now() + 11 * 60_000);
      usePackUi.setState({ ready: false, meta: EMPTY_META });
      calls.length = 0;
      await quietCheck();
      return calls.length;
    };
    await dbSet(KEY, older, smallStore);
    expect(await restart()).toBe(1);
    expect(usePackUi.getState().meta.index).toHaveLength(1);
    expect(await restart()).toBe(0);
  });

  it('does not call a tunnel a token problem', async () => {
    answer = () => index([]);
    await go();
    answer = () => Promise.reject(new TypeError('Failed to fetch'));
    await checkNow();
    expect(usePackUi.getState().checkError).toMatch(/인터넷/);
    expect(usePackUi.getState().meta.problem).toBeUndefined();
  });

  it('does not call the login page of a Wi-Fi a problem of the repository', async () => {
    answer = () => index([]);
    await go();
    answer = () => new Response('<html>', { status: 404, headers: { 'content-type': 'text/html' } });
    await checkNow();
    expect(usePackUi.getState().checkError).toMatch(/와이파이/);
    expect(usePackUi.getState().meta.problem).toBeUndefined();
  });

  it('does not push a pack that was removed', async () => {
    answer = (p) => (p.endsWith('index.json') ? index([row('a')]) : new Response(file('a')));
    await go();
    await fetchPacks([row('a')]);
    await removeInstalled('a');
    expect(currentUpdates()).toMatchObject([{ removed: true }]);
    await fetchPacks([row('a')]);
    expect(usePackUi.getState().meta.removed).toEqual([]);
  });
});

describe('the file of number-changed questions', () => {
  const both = (v = 1) => json({ format: 'jobhunter.index.v1', packs: [row('a')], twins: [twinRow(v), { ...twinRow(v), id: 'other' }] });

  it('is offered beside the packs, kept, and renewed like them', async () => {
    let v = 1;
    answer = (p) => (p.endsWith('index.json') ? both(v) : new Response(p.endsWith('twins.json') ? twinBytes(v) : file('a')));
    await go();
    expect(currentUpdates().map((u) => u.row.id)).toEqual(['a', TWINS_ID]);
    await fetchPacks(currentUpdates().map((u) => u.row));
    expect(job().items.map((i) => [i.state, i.title])).toEqual([
      ['done', '책 a'],
      ['done', '숫자 바꾼 문제'],
    ]);
    expect(currentUpdates()).toEqual([]);
    expect(useLibrary.getState().twinFile).toMatchObject({ version: 1, questions: 1 });
    expect(useLibrary.getState().twins.get('a-01')).toEqual(form);
    expect(useLibrary.getState().packs).toHaveLength(1);
    v = 2;
    await checkNow();
    expect(currentUpdates()).toMatchObject([{ from: 1, row: { id: TWINS_ID, version: 2 } }]);
    await fetchPacks(currentUpdates().map((u) => u.row));
    expect((await loadTwins())?.file.version).toBe(2);
  });

  it('is refused when it is broken or not the one of the list; the packs stay as they are', async () => {
    let body: Uint8Array | string = twinBytes(3);
    answer = (p) => (p.endsWith('index.json') ? both() : new Response(p.endsWith('twins.json') ? (body as BodyInit) : file('a')));
    await go();
    await fetchPacks([row('a'), twinRow()]);
    expect(states()).toEqual(['done', 'error']);
    expect(job().items[1].error).toMatch(/서로 달라요/);
    body = new TextDecoder().decode(twinBytes()).slice(0, -3);
    await fetchPacks([twinRow()]);
    expect(job().items[0].error).toMatch(/깨졌/);
    expect(await loadTwins()).toBeUndefined();
    expect(useLibrary.getState()).toMatchObject({ status: 'ready', packs: [{ pack: { id: 'a' } }] });
  });

  it('keeps the numbers that an answer was given to when a new file has others', async () => {
    const other = packTwins([{ key: 6, answer: 2, text: { stem: '숫자 6', choices: ['1', '2'], sol: [] } }]);
    const next = (version: number) => new File([JSON.stringify({ ...twins(version), questions: { 'a-01': other } })], 'twins.json');
    const ask = async () => false;
    await importFiles([new File([file('a')], 'a.jhpack'), new File([twinBytes(1)], 'twins.json')], ask);
    expect(job().items[1].id).toBe(TWINS_ID);
    const report = { qid: 'a-01', twin: 5, text: '오타', at: 1 };
    useStore.setState({ ...initialState(), hydrated: true, reports: [report] });
    for (const v of [2, 3]) {
      await importFiles([next(v)], ask);
      const lib = useLibrary.getState();
      expect(twinKeys(lib.twins, 'a-01')).toEqual([6]);
      expect(withNumbers(lib.questions.get('a-01')!, lib.twins, 5)).toMatchObject({ stem: '숫자 5', gone: true });
    }
    // the version before an answer as printed: the next one is counted from there
    useStore.setState({ reports: [], q: { 'a-01': { ...record(undefined, { ok: true, pick: 1, sec: 1, at: 1 }, '2026-01-01'), past: 5 } } });
    await importFiles([next(4)], ask);
    expect(withNumbers(useLibrary.getState().questions.get('a-01')!, useLibrary.getState().twins, 5)).toBeDefined();
    useStore.setState({ q: {} });
    await importFiles([next(5)], ask);
    expect(useLibrary.getState().twins.get('a-01')).toEqual(other);
  });

  it('comes from a file, too, and goes with everything else', async () => {
    const ask = vi.fn(async () => false);
    await importFiles([new File([twinBytes(2)], 'twins.json')], ask);
    expect(states()).toEqual(['done']);
    await importFiles([new File([twinBytes(1)], 'twins.json')], ask);
    expect(ask).toHaveBeenCalledWith('숫자 바꾼 문제', 2, 1);
    expect(useLibrary.getState().twinFile?.version).toBe(2);
    await useLibrary.getState().remove(TWINS_ID);
    expect(useLibrary.getState().twinFile).toBeUndefined();
    expect(useLibrary.getState().twins.has('a-01')).toBe(false);
  });
});

describe('downloads', () => {
  /** answers like a connection that dies after the first bytes */
  const broken = () =>
    new Response(
      new ReadableStream({
        start(c) {
          c.enqueue(new Uint8Array(20));
          setTimeout(() => c.error(new TypeError('network')), 5);
        },
      }),
    );

  it('tries once more when the connection breaks', async () => {
    let n = 0;
    answer = (p) => (p.endsWith('index.json') ? index([row('a')]) : n++ ? new Response(file('a')) : broken());
    await go();
    const waiting: (boolean | undefined)[] = [];
    const stop = usePackUi.subscribe((x) => waiting.at(-1) !== x.job?.items[0].waiting && waiting.push(x.job?.items[0].waiting));
    await fetchPacks([row('a')]);
    stop();
    expect(states()).toEqual(['done']);
    expect(n).toBe(2);
    expect(waiting.slice(-2)).toEqual([true, false]); // said while it waits, taken back with the first bytes
  });

  it('gives up after the second time, installs nothing and goes on with the next pack', async () => {
    answer = (p) => (p.endsWith('index.json') ? index([row('a'), row('b')]) : p.includes('/a.') ? broken() : new Response(file('b')));
    await go();
    await fetchPacks([row('a'), row('b')]);
    expect(states()).toEqual(['error', 'done']);
    expect(job().items[0].error).toMatch(/연결이 끊겼/);
    expect(useLibrary.getState().packs.map((p) => p.pack.id)).toEqual(['b']);
  });

  it('refuses a file that is not the pack of the list', async () => {
    answer = (p) => (p.endsWith('index.json') ? index([row('a'), row('b', 2)]) : new Response(p.includes('/a.') ? file('other') : file('b', 1)));
    await go();
    await fetchPacks([row('a'), row('b', 2)]);
    expect(states()).toEqual(['error', 'error']);
    expect(job().items[0].error).toMatch(/서로 달라요/);
    expect(await listPacks()).toEqual([]);
  });

  it('says when the repository lists a file that is not there', async () => {
    answer = (p) => (p.endsWith('index.json') ? index([row('a')]) : json({ message: 'Not Found' }, 404));
    await go();
    await fetchPacks([row('a')]);
    expect(job().items[0].error).toMatch(/파일이 없어요/);
  });

  it('stops everything when the network is gone', async () => {
    answer = () => index([row('a'), row('b')]);
    await go();
    answer = () => Promise.reject(new TypeError('Failed to fetch'));
    await fetchPacks([row('a'), row('b')]);
    expect(states()).toEqual(['error', 'stopped']);
    expect(job().running).toBe(false);
  });

  it('can be cancelled, and runs only once at a time', async () => {
    answer = (p, signal) =>
      p.endsWith('index.json') ? index([row('a')]) : new Promise((_, no) => signal.addEventListener('abort', () => no(new DOMException('x', 'AbortError'))));
    await go();
    const run = fetchPacks([row('a')]);
    expect(await fetchPacks([row('a')])).toBe(false);
    await new Promise((r) => setTimeout(r, 20));
    cancelJob();
    await run;
    expect(states()).toEqual(['stopped']);
    expect(await listPacks()).toEqual([]);
  });

  it('says so before the download when the phone is full', async () => {
    answer = () => index([row('a')]);
    await go();
    calls.length = 0;
    vi.stubGlobal('navigator', { onLine: true, storage: { estimate: async () => ({ quota: 1000, usage: 999 }) } });
    await fetchPacks([row('a')]);
    expect(job().items[0].error).toMatch(/저장 공간이 부족/);
    expect(calls).toHaveLength(0);
  });
});

describe('files', () => {
  const asFile = (b: Uint8Array, name: string) => new File([b.slice()], name);

  it('takes packs, refuses other files, and asks before going back a version', async () => {
    const ask = vi.fn(async () => false);
    await importFiles([asFile(file('a', 2), 'a.jhpack'), asFile(new Uint8Array(50), 'photo.jpg')], ask);
    expect(states()).toEqual(['done', 'error']);
    expect(job().items[0].title).toBe('책 a');
    expect(ask).not.toHaveBeenCalled();
    const video = asFile(new Uint8Array(50), 'video.mov');
    const whole = vi.spyOn(video, 'arrayBuffer');
    await importFiles([video], ask);
    expect(states()).toEqual(['error']);
    expect(whole).not.toHaveBeenCalled();
    await importFiles([asFile(file('a', 1), 'old.jhpack')], ask);
    expect(ask).toHaveBeenCalledWith('책 a', 2, 1);
    expect(useLibrary.getState().packs[0].pack.version).toBe(2);
  });
});
