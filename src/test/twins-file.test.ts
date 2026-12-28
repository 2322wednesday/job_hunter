// @vitest-environment node
// scripts/pack/twins.mjs with a small book that was written for this test: from the functions of docs/TWINS.md to the file
// that the phone reads.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { encodePack } from '../pack/format';
import { decodeTwins, gist, twinKeys, withNumbers, type TwinFile } from '../pack/twins';
import type { Block, Pack, Question, Quick } from '../types/question';

const dir = mkdtempSync(path.join(tmpdir(), 'jh-twins-'));
afterAll(() => rmSync(dir, { recursive: true }));

const src = { section: '연습', no: '01' };
const table = { k: 'table' as const, title: '반별 학생 수', unit: '(단위: 명)', head: [['반', '남학생', '여학생']], rows: [['1반', '12', '18'], ['2반', '15', '10']] };
const five = (...t: string[]) => t.map((x) => ({ t: x }));
const QUESTIONS: Question[] = [
  { id: 'xy-u1-01', type: 't', group: 'g', src, stem: '1반 학생은 모두 몇 명인가?', choices: five('28명', '29명', '30명', '31명', '32명'), answer: 3, sol: [{ k: 'p', t: '12 + 18 = 30명이다.' }] },
  { id: 'xy-u1-02', type: 't', group: 'g', src, stem: '2반 학생은 모두 몇 명인가?', choices: five('23명', '24명', '25명', '26명', '27명'), answer: 3, sol: [{ k: 'p', t: '15 + 10 = 25명이다.' }] },
  { id: 'xy-u1-03', type: 't', src, stem: '한 상자에 사과가 6개씩 4상자 있다. 사과는 모두 몇 개인가?', choices: five('20개', '22개', '24개', '26개', '28개'), answer: 3, sol: [{ k: 'p', t: '6 × 4 = 24개이다.' }] },
  // three answers for eight versions
  ...['04', '05', '06', '07'].map((no): Question => ({ id: `xy-u1-${no}`, type: 't', src, stem: '오늘이 월요일일 때 15일 뒤는 무슨 요일인가?', choices: five('월요일', '화요일', '수요일', '목요일', '금요일'), answer: 2, sol: [{ k: 'p', t: '7일마다 같은 요일이므로 15일 뒤는 화요일이다.' }] })),
];
/** the choices are pictures of charts */
const GRAPH: Question = {
  id: 'xy-u1-08',
  type: 't',
  src,
  stem: '전월 대비 방문자의 증감을 바르게 나타낸 것은?',
  body: [{ k: 'table', unit: '(단위: 명)', head: [['3월', '4월', '5월']], rows: [['200', '250', '210']] }],
  choices: ['50, 40', '40, −40', '50, −40', '−50, 40', '50, −50'].map((v) => ({ img: 'p', alt: `막대그래프, 4~5월 증감(명): ${v}` })),
  answer: 3,
  sol: [{ k: 'p', t: '4월은 250 − 200 = 50명, 5월은 210 − 250 = −40명이다.' }],
};
const pack: Pack = { format: 'jobhunter.pack.v1', id: 'xy', version: 1, title: '시험', short: '시험', areas: [], groups: { g: [table] }, questions: [...QUESTIONS, GRAPH], exams: [], assets: {} } as unknown as Pack;
const APPLES = `
@twin('xy-u1-03')
def _(r):
    a, b = r(6, 3, 9), r(4, 3, 9)
    check(sum([a] * b) == a * b)
    return Twin(a * b, around(2), {'6': a, '4': bSOL})
`;
const DAYS = `
def days(r):
    n = r(15, [15, 16, 17, 22, 23, 24, 29, 30, 31, 36, 37, 38])
    day = '월화수목금토일'[n % 7] + '요일'
    check([*'월화수목금토일' * 6][n] == day[0])
    return Twin(day, listed('월요일', '화요일', '수요일', '목요일', '금요일'), {'15': n}, edit={'뒤는 화요일': '뒤는 [[day]]'})


for no in ('04', '05', '06', '07'):
    twin('xy-u1-' + no, keep='7일', few='three days only')(days)
`;
const CLASSES = `
@twin('xy-u1-01', 'xy-u1-02', keep='1반 2반')
def _(r):
    a, b, c, d = r(12, 10, 19), r(18, 10, 19), r(15, 10, 19), r(10, 10, 19)
    check(a + b == len([*range(a), *range(b)]))
    check(c + d == len([*range(c), *range(d)]))
    rows = [[[a, b], [c, d]]]
    return Twin(a + b, around(1), {'12': a, '18': b, '30': a + b}, tables=rows), Twin(c + d, around(1), {'15': c, '10': d, '25': c + d}, tables=rows)
`;
const VISITORS = `
@twin('xy-u1-08', keep='3월 4월 5월')
def _(r):
    a, b, c = r(200, 100, 300, 10), r(250, 100, 300, 10), r(210, 100, 300, 10)
    up, on = b - a, c - b
    need(up, on, up != on, up != -on)
    check(a + up + on == c)
    return Twin([up, on], graphs([up, -on], [-up, on], [up, -up], [-on, on], [on, up], x=['4월', '5월'], unit='(단위: 명)'), tables=[[[a, b, c]]], sol='4월은 [[b]] − [[a]] = [[up]]명, 5월은 [[c]] − [[b]] = [[on]]명이다.')
`;
const right = (x: Question): string => (x.choices[x.answer - 1] as { t: string }).t;
/** `more`: how the solution of the apples is written */
const functions = (more = ", '24': a * b}") => writeFileSync(path.join(dir, 'twins/xy/a.py'), `from kit import *\n${APPLES.replace('SOL}', more)}\n${CLASSES}\n${DAYS}\n${VISITORS}`);

mkdirSync(path.join(dir, 'twins/xy'), { recursive: true });
mkdirSync(path.join(dir, 'packs'));
writeFileSync(path.join(dir, 'packs/xy.jhpack'), encodePack(pack, new Uint8Array()));
writeFileSync(path.join(dir, 'index.json'), JSON.stringify({ packs: [{ id: 'xy', file: 'packs/xy.jhpack' }] }));

const target = path.join(dir, 'packs/twins.json');
const build = () => spawnSync('node', ['scripts/pack/twins.mjs'], { env: { ...process.env, PACK_DATA: dir }, encoding: 'utf8' });
const file = (): TwinFile => decodeTwins(new Uint8Array(readFileSync(target)).buffer);
const row = () => JSON.parse(readFileSync(path.join(dir, 'index.json'), 'utf8')).twins[0];
const shown = (f: TwinFile, id: string) => {
  const q = { ...QUESTIONS.find((x) => x.id === id)!, ...(/0[12]$/.test(id) && { shared: [table] }) };
  const twins = new Map(Object.entries(f.questions));
  return twinKeys(twins, id).map((key) => withNumbers<Question & { twin?: number; shared?: Block[]; quick?: Quick }>(q, twins, key)!);
};

const SLOW = 60_000; // each of these starts other programs

describe('the kit that changes the numbers', () => {
  it('is what the sample of the app was made with', { timeout: SLOW }, () => {
    const got = spawnSync('node', ['scripts/pack/twins.mjs', '--sample', '--check'], { encoding: 'utf8' });
    expect(got.stdout + got.stderr).toContain('src/content/sample.twins.json is up to date');
  });
  it.each(['test_kit.py', 'test_tables.py', 'test_quick.py'])('passes its own tests: %s', { timeout: SLOW }, (file) => {
    const r = spawnSync('python3', [`scripts/pack/twins/${file}`], { encoding: 'utf8' });
    expect(r.status, r.stderr).toBe(0);
  });
});

describe('the file of number-changed questions', { timeout: SLOW }, () => {
  it('holds what the functions make, in an order without the same answer twice', () => {
    functions();
    const r = build();
    expect(r.stderr).toBe('');
    const f = file();
    expect([f.version, Object.keys(f.questions).sort()]).toEqual([1, pack.questions.map((q) => q.id)]);
    expect(row()).toMatchObject({ id: 'twins', version: 1, questions: pack.questions.length, bytes: readFileSync(target).length });
    for (const q of QUESTIONS) {
      const all = shown(f, q.id);
      expect(all.length).toBe(8);
      const said = all.map((x) => gist(right(x)));
      said.forEach((t, i) => expect(t, `${q.id} ${said}`).not.toBe(said[(i + 1) % said.length])); // the first follows the last
      for (const x of all) expect(x.sol[0]).toMatchObject({ t: expect.stringContaining(`${right(x)}이다`) });
    }
    // questions on one table: the same key is the same table, whatever their order
    const [a, b] = ['xy-u1-01', 'xy-u1-02'].map((id) => shown(f, id));
    expect(a.map((x) => x.twin)).toEqual(b.map((x) => x.twin));
    a.forEach((x, i) => expect(x.shared).toEqual(b[i].shared));
    expect(new Set(a.map((x) => JSON.stringify(x.shared))).size).toBe(8);
  });
  it('has charts where the choices of the book are pictures, and the same in words', () => {
    const f = file();
    const twins = new Map(Object.entries(f.questions));
    const all = twinKeys(twins, GRAPH.id).map((key) => withNumbers(GRAPH, twins, key)!);
    expect(all).toHaveLength(8);
    for (const x of all) {
      const [a, b, c] = (x.body![0] as unknown as { rows: string[][] }).rows[0].map(Number);
      const minus = (n: number) => String(n).replace('-', '−');
      expect(x.choices[x.answer - 1]).toEqual({
        chart: { k: 'chart', kind: 'bar', unit: '(단위: 명)', x: ['4월', '5월'], series: [{ name: '', v: [minus(b - a), minus(c - b)] }] },
        alt: `막대그래프 (단위: 명). 4월 ${minus(b - a)}, 5월 ${minus(c - b)}`,
      });
      expect(new Set(x.choices.map((k) => JSON.stringify(k))).size).toBe(5);
    }
    const answers = all.map((x) => JSON.stringify(x.choices[x.answer - 1]));
    answers.forEach((t, i) => expect(t).not.toBe(answers.at(i - 1)));
  });
  it('gets a higher version only when it changes, also when the file was lost', () => {
    const before = readFileSync(target);
    expect(build().stdout).toMatch(/v1: .*unchanged/);
    expect(readFileSync(target).equals(before)).toBe(true);
    functions("}, sol='[[a]] × [[b]] = [[a * b]]개이다.'"); // the same words made in another way
    expect(build().stdout).toMatch(/unchanged/);
    functions("}, sol='상자마다 [[a]]개이므로 [[a]] × [[b]] = [[a * b]]개이다.', new='more words'");
    const keys = shown(file(), 'xy-u1-01').map((x) => x.twin);
    expect(build().stdout).toMatch(/v2: /);
    expect([file().version, row().version]).toEqual([2, 2]);
    expect(shown(file(), 'xy-u1-01').map((x) => x.twin)).toEqual(keys); // what did not change keeps its keys
    rmSync(target);
    expect(build().stdout).toMatch(/v3: /);
    writeFileSync(target, readFileSync(target, 'utf8').slice(0, 500));
    const broken = build();
    expect([broken.status, broken.stderr]).toEqual([1, expect.stringMatching(/is damaged/)]);
    rmSync(target);
  });
  it('brings the quick solutions, also of a question that keeps its numbers', () => {
    functions();
    build();
    const keys = shown(file(), 'xy-u1-03').map((x) => x.twin);
    const version = file().version;
    expect(file().quick).toBeUndefined();
    functions(`, '24': a * b}, quick=quick('세트로 묶기', '[[a]]개씩 [[b]]상자 → [[a]] × [[b]] = **[[a * b]]개**', tip='한 상자가 한 세트예요.')`);
    build();
    const f = file();
    expect(f.version).toBe(version + 1);
    expect(f.quick).toEqual({ 'xy-u1-03': { ways: ['세트로 묶기'], steps: ['6개씩 4상자 → 6 × 4 = **24개**'], tip: '한 상자가 한 세트예요.' } });
    const all = shown(f, 'xy-u1-03');
    expect(all.map((x) => x.twin)).toEqual(keys); // an answer that hangs on a version stays with it
    for (const x of all) expect(x.quick?.steps).toEqual([expect.stringMatching(new RegExp(`= \\*\\*${right(x)}\\*\\*$`))]);
    expect(shown(f, 'xy-u1-01')[0].quick).toBeUndefined();
    // and one without versions
    writeFileSync(path.join(dir, 'twins/xy/b.py'), `from kit import *\nskip('xy-u1-08', 'stays', quick('추세 읽기', '늘었다가 줄어요 → **[[right]]**', tip='부호부터 봐요.'))\n`);
    writeFileSync(path.join(dir, 'twins/xy/a.py'), readFileSync(path.join(dir, 'twins/xy/a.py'), 'utf8').replace(VISITORS, ''));
    const r = build();
    expect(r.stderr).toMatch(/xy-u1-08/); // its versions are gone: said aloud
    expect(file().quick?.['xy-u1-08']).toEqual({ ways: ['추세 읽기'], steps: ['늘었다가 줄어요 → **③**'], tip: '부호부터 봐요.' });
    expect(file().questions['xy-u1-08']).toBeUndefined();
    writeFileSync(path.join(dir, 'twins/xy/b.py'), '');
    functions();
    build();
  });
  it('is not written with a mistake in it', () => {
    const { version } = row();
    functions("}, sol=[tab([['가', '나'], ['다']])], new='x'");
    const crooked = build();
    expect([crooked.status, crooked.stderr]).toEqual([1, expect.stringMatching(/xy-u1-03: .*sol/)]);
    functions("}, sol='$\\\\nosuch{a}$이다.', new='x'");
    const formula = build();
    expect([formula.status, formula.stderr]).toEqual([1, expect.stringMatching(/xy-u1-03: .*nosuch/)]);
    functions("}, sol='[[a + b]]개이다.'");
    const text = build();
    expect([text.status, text.stderr]).toEqual([1, expect.stringMatching(/xy-u1-03: .*not the text of the book/)]);
    functions(`, '24': a * b}, quick=quick('세트로 묶기', '$\\\\nosuch{a}$ → **[[a * b]]개**')`);
    const quick = build();
    expect([quick.status, quick.stderr]).toEqual([1, expect.stringMatching(/xy-u1-03: .*nosuch/)]);
    expect(row().version).toBe(version);
  });
});
