// @vitest-environment node
// The guard of the public repository and the check of a book's description. Both live in scripts/, outside of the app.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error a plain script without types
import { blockLines, bookErrors, checkBlocks } from '../../scripts/pack/raw.mjs';

describe('check-public', () => {
  /** What the guard says about a repository that holds the sample questions and one more file, and about questions of a
   *  book beside it. */
  const look = (file?: string, body: string | Uint8Array = 'x', book?: object[]): string => {
    const dir = mkdtempSync(path.join(tmpdir(), 'jh-guard-'));
    try {
      for (const f of ['scripts/check-public.mjs', 'src/content/sample.json', 'src/content/sample.twins.json']) {
        mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
        copyFileSync(f, path.join(dir, f));
      }
      if (file) {
        mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
        writeFileSync(path.join(dir, file), body);
      }
      if (book) {
        mkdirSync(path.join(dir, 'pack-data/books/xy/raw'), { recursive: true });
        writeFileSync(path.join(dir, '.gitignore'), 'pack-data/\n');
        spawnSync('git', ['init', '-q'], { cwd: dir });
        writeFileSync(path.join(dir, 'pack-data/books/xy/book.json'), JSON.stringify({ title: '예시 문제집', pages: 'xybook' }));
        writeFileSync(path.join(dir, 'pack-data/books/xy/raw/u.json'), JSON.stringify({ questions: book }));
      }
      const r = spawnSync('node', ['scripts/check-public.mjs'], { cwd: dir, encoding: 'utf8' });
      return r.status ? r.stderr : '';
    } finally {
      rmSync(dir, { recursive: true });
    }
  };

  it('lets code, texts and the icons pass', () => {
    expect(look()).toBe('');
    expect(look('src/home/plan.ts', "import { x } from '../home/plan';")).toBe('');
    expect(look('public/icons/new.png', new Uint8Array(4000))).toBe('');
  });
  it('stops kinds of files it does not know, and large ones', () => {
    for (const f of ['docs/page.gif', 'docs/a.txt', 'public/hw.bin', '.env', 'docs/scan.png', 'x.jhpack']) expect(look(f), f).toMatch(/unknown kind/);
    expect(look('public/icons/page.png', new Uint8Array(200_000))).toMatch(/too large/);
    expect(look('src/content/all.json', JSON.stringify('가'.repeat(150_000)))).toMatch(/too much/);
  });
  it('stops questions, keys, folders of a computer, addresses and packed files', () => {
    expect(look('src/content/a.json', JSON.stringify({ unit: 'm1', questions: [{ no: '01', stem: '문제' }] }))).toMatch(/questions of a pack/);
    expect(look('src/a.ts', `const t = '${'github_pat_'}${'A1'.repeat(30)}';`)).toMatch(/token/);
    expect(look('docs/a.md', `see ${'/ho'}me/somebody/books/`)).toMatch(/folder/);
    expect(look('docs/a.md', `ask me${'@'}example.com`)).toMatch(/e-mail/);
    expect(look('src/a.ts', `const p = '${'iVBORw0K'.repeat(200)}';`)).toMatch(/base64/);
  });
  it('stops modules that change the numbers of a book, however they are written', () => {
    for (const call of ["@twin('xy-u1-01')", '@kit.twin(\n    "xy-u1-01")', "@twin('sample-a-01', 'xy-u1-01')", "kit.skip('xy-u1-01', 'why')"]) expect(look('scripts/a.py', call), call).toMatch(/book question xy-u1-01/);
    expect(look('scripts/a.py', "@twin('sample-a-01', keep='2024년')\ndef _(r): return 'a-b'")).toBe('');
  });
  it('stops what repeats a book: its words, also escaped, and the numbers of its tables', () => {
    const sentence = '어느 마을의 도서관이 새로 산 책은 모두 열두 상자이고 상자마다 책의 수가 다르다';
    const table = { k: 'table', head: [['구분', '2021년', '2022년', '2023년']], rows: [['가', '1,204', '3,517', '2,268'], ['나', { t: '918' }, '4,403', '877'], ['다', '2,741', '659', '3,092']] };
    const book = [{ no: '01', stem: '다음 표를 보고 답하시오.', body: [table], choices: [{ t: '1' }], sol: [{ k: 'p', t: sentence }] }];
    expect(look('docs/a.md', 'a text of its own, 1,204 and 3,517', book)).toBe('');
    expect(look('docs/a.md', `x ${sentence} y`, book)).toMatch(/docs\/a\.md ← xy\/u\.json 01/);
    expect(look('src/a.ts', `const s = '${[...sentence].map((c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`).join('')}';`, book)).toMatch(/repeats a book/);
    expect(look('src/a.ts', 'const v = [1204, 3517, 2268, 918, 4403];', book)).toMatch(/repeats a book/);
    expect(look('src/a.ts', "const v = [['1,204', '918', '2,741', '3,517', '4,403', '659']];", book)).toBe(''); // no row and no column goes on like this
    expect(look('src/a.ts', 'const v = [[2019, 2020, 2021, 2022, 2023], [100, 200, 300, 400, 500]];', [{ no: '02', stem: '2019, 2020, 2021, 2022, 2023', body: [], choices: ['100', '200', '300', '400', '500'].map((t) => ({ t })), sol: [{ k: 'p', t: '100, 200, 300, 400, 500' }] }])).toBe('');
  });
});

describe('charts that the app draws', () => {
  const chart = { k: 'chart', kind: 'bar', title: '분기별 판매량', unit: '개', x: ['1분기', '2분기'], series: [{ name: '가', v: ['1,204', '−3.5%'] }] };
  const errors = (patch: object): string => {
    const out: string[] = [];
    checkBlocks([{ ...chart, ...patch }], 'body', (m: string) => out.push(m));
    return out.join('\n');
  };

  it('need names, and a value or a dash in every place', () => {
    expect(errors({})).toBe('');
    expect(errors({ series: [{ name: '가', v: ['−', ''] }] })).toBe('');
    expect(errors({ series: [{ name: '가', v: ['1'] }] })).toMatch(/"가" has 1 values for 2 places/);
    expect(errors({ series: [{ name: '가', v: ['1', '없음'] }] })).toMatch(/"없음" is no value/);
    expect(errors({ series: [{ v: ['1', '2'] }] })).toMatch(/list of \{name, v\}/);
    expect(errors({ x: [] })).toMatch(/list of names/);
    expect(errors({ kind: 'radar' })).toMatch(/kind/);
    expect(errors({ kind: 'points' })).toMatch(/two series/);
    expect(errors({ series: Array.from({ length: 7 }, () => chart.series[0]) })).toMatch(/colours/);
    expect(errors({ colour: 'red' })).toMatch(/unknown key/);
  });
  it('are printed with their values', () => {
    expect(blockLines([chart]).join('\n')).toMatch(/분기별 판매량[\s\S]*1분기[\s\S]*가 \| 1,204 \| −3\.5%/);
  });
});

describe('book.json', () => {
  const tax = { areas: [{ id: 'gsat-su', types: [] }] };
  const unit = { id: 'm1su', section: '모의고사 1회 수리', numbers: ['01', '02', '03'], q: '71-73', sol: '378', about: '응용계산', key: '35?' };
  const book = { id: 'xy', title: '예시 문제집', short: '예시', pages: 'mybook', units: [unit] };
  const errors = (patch: object, u: object = {}): string => bookErrors({ ...book, units: [{ ...unit, ...u }], ...patch }, 'xy', tax).join('\n');

  it('accepts the example of docs/EXTRACTION.md', () => {
    expect(errors({}, { exam: { title: '1회', area: 'gsat-su', minutes: 30 } })).toBe('');
    const text = /### book\.json\n\n```jsonc\n([\s\S]*?)```/.exec(readFileSync('docs/EXTRACTION.md', 'utf8'))![1];
    expect(bookErrors(JSON.parse(text.replace(/ +\/\/ .*$/gm, '')), 'xy', tax)).toEqual([]);
  });
  it('names what the phone or the work orders would miss', () => {
    expect(errors({ short: undefined })).toMatch(/"short"/);
    expect(errors({ id: 'zz' })).toMatch(/name of the folder/);
    expect(errors({}, { q: undefined })).toMatch(/m1su: "q"/);
    expect(errors({}, { key: undefined })).toMatch(/"key"/);
    expect(errors({}, { key: '35' })).toMatch(/one digit per question \(3\)/);
    expect(errors({}, { numbers: ['01', '01', '03'] })).toMatch(/"numbers"/);
    expect(errors({}, { exam: { title: '1회', area: 'nope', minutes: 30 } })).toMatch(/"exam"/);
  });
});
