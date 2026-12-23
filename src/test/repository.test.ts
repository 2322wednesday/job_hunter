// @vitest-environment node
// The guard of the public repository and the check of a book's description. Both live in scripts/, outside of the app.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error a plain script without types
import { bookErrors } from '../../scripts/pack/raw.mjs';

describe('check-public', () => {
  /** What the guard says about a repository that holds the sample questions and one more file. */
  const look = (file?: string, body: string | Uint8Array = 'x'): string => {
    const dir = mkdtempSync(path.join(tmpdir(), 'jh-guard-'));
    try {
      for (const f of ['scripts/check-public.mjs', 'src/content/sample.json']) {
        mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
        copyFileSync(f, path.join(dir, f));
      }
      if (file) {
        mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
        writeFileSync(path.join(dir, file), body);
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
