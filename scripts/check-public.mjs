#!/usr/bin/env node
// Guard for the PUBLIC repository: book pages, extracted questions and packs must never be tracked or built.
// Runs before every build and in CI. Usage: node scripts/check-public.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const problems = [];

let files;
try {
  files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8', maxBuffer: 64 << 20 })
    .split('\0')
    .filter(Boolean);
} catch {
  // not a git checkout (e.g. a source archive): look at the folders themselves
  const SKIP = ['node_modules', '.git', 'dist', 'srcs', 'pack-data'];
  const walk = (d) => readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => (SKIP.includes(e.name) ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  files = walk('.');
}
files = files.filter((f) => existsSync(path.join(root, f))); // deleted, but not yet for git
const size = (f) => statSync(path.join(root, f)).size;
/** a text of the repository; \uXXXX in it is read like the letter */
const read = (f) => readFileSync(path.join(root, f), 'utf8').replace(/\\u([\da-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));

// Only kinds of files that are known to be harmless; whatever is new has to be allowed here first.
const TEXT = /\.(tsx?|mjs|js|json|md|html|css|py|ya?ml)$|^\.gitignore$|^LICENSE$/;
const BINARY = [
  { re: /^public\/icons\/[\w-]+\.png$/, max: 20_000 }, // the app's own icons; page scans are pictures too, and larger
  { re: /^public\/fonts\/[\w-]+\.woff2$/, max: 400_000 },
];
const LOCK = 'package-lock.json';
for (const f of files) {
  if (/^(srcs|pack-data)(\/|$)/.test(f)) problems.push(`${f}: must stay out of the public repository`);
  else if (TEXT.test(f)) {
    if (f !== LOCK && size(f) > 300_000) problems.push(`${f}: ${Math.round(size(f) / 1000)} kB is too much for a text written by hand`);
  } else if (!BINARY.some(({ re, max }) => re.test(f) && size(f) <= max)) problems.push(`${f}: unknown kind of file, or too large. If everybody may see it, allow it in scripts/check-public.mjs`);
}
const texts = files.filter((f) => TEXT.test(f) && f !== LOCK);

// Question data: the only pack in the repository is the small set written for this app, with its number-changed versions.
// (book-unit-no is what the documents call the id of a question.)
const SAMPLES = ['src/content/sample.json', 'src/content/sample.twins.json'];
for (const f of texts) {
  if (f.endsWith('.json') && !SAMPLES.includes(f) && /jobhunter\.(pack|twins)\.v|\\?"(stem|solScan)\\?"\s*:/.test(read(f))) problems.push(`${f}: looks like questions of a pack`);
  if (f.endsWith('.py')) for (const [, call] of read(f).matchAll(/(?:\btwin|\bskip)\(([^)]*)/g)) for (const [, id] of call.matchAll(/["']([a-z]\w*-[\w-]+)["']/g)) if (!/^(sample|book)-/.test(id)) problems.push(`${f}: changes the numbers of the book question ${id}; such files belong into pack-data/twins`);
}

// Secrets and private details in any text.
const SECRETS = [
  [/github_pat_\w{40}|\bgh[a-z]_\w{36}|\bsk-[\w-]{30}|PRIVATE KEY-{5}/, 'a token or key'],
  [/(?<![\w.])\/(home|Users)\/[\w.-]+\//, 'a folder of this computer'],
  [/[\w.+-]+@[\w-]+(\.[\w-]+)*\.(com|net|org|kr|io|me)\b/, 'an e-mail address'],
  [/[A-Za-z\d+/]{1000}/, 'a file packed into text (base64)'],
];
for (const f of texts) for (const [re, what] of SECRETS) if (re.test(read(f))) problems.push(`${f}: contains ${what}`);

// Names of other services and the like, one a line. The list itself is private, so CI does not have it.
const list = path.join(root, 'pack-data/private-words.txt');
const words = existsSync(list) ? readFileSync(list, 'utf8').toLowerCase().split('\n').map((w) => w.trim()).filter((w) => w && !w.startsWith('#')) : [];
for (const f of texts) for (const w of words) if (read(f).toLowerCase().includes(w)) problems.push(`${f}: contains “${w}” (pack-data/private-words.txt)`);

const sample = JSON.parse(read('src/content/sample.json'));
if (sample.id !== 'sample' || Object.keys(sample.assets).length) problems.push('src/content/sample.json: must be the picture-free sample written for this app');
if (sample.questions.length > 60) problems.push('src/content/sample.json: too many questions for a sample');
for (const q of sample.questions) if (!q.id.startsWith('sample-') || q.src.section !== '맛보기') problems.push(`src/content/sample.json: ${q.id} is not marked as a sample question`);

for (const id of Object.keys(JSON.parse(read('src/content/sample.twins.json')).questions)) if (!sample.questions.some((q) => q.id === id)) problems.push(`src/content/sample.twins.json: ${id} is no sample question`);

// Text of the books: on the machine that has the extracted questions, no public file may repeat a passage of them, nor the
// numbers of a table, a chart or a calculation. (CI does not have them; run this before every push.)
let compared = 0;
const books = path.join(root, 'pack-data/books');
if (existsSync(books)) {
  const N = 22; // characters without spaces; shorter runs are ordinary exam language
  const squeeze = (t) => t.replace(/[\s"'‘’“”*_~]+/g, '');
  const where = new Map(); // piece of a public file → file
  for (const f of texts) {
    for (const run of read(f).split(/\n|\\n/)) {
      if (!/[가-힣]{2}/.test(run)) continue;
      const t = squeeze(run);
      for (let i = 0; i + N <= t.length; i++) where.set(t.slice(i, i + N), f);
    }
  }
  const hits = new Map();
  const RUN = 5; // numbers in a row, with 12 digits together; not 2019, 2020, 2021 …, and not 10, 20, 30 …
  const runs = (texts) => {
    const n = texts.flatMap((t) => (t.match(/\d[\d,{}]*(?:\.\d+)?/g) ?? []).map((x) => x.replace(/[,{}]/g, ''))).filter((x) => !/^(19|20)\d\d$/.test(x));
    const out = [];
    for (let i = 0; i + RUN <= n.length; i++) {
      const w = n.slice(i, i + RUN);
      const steps = new Set(w.slice(1).map((x, k) => (x - w[k]).toFixed(6)));
      if (steps.size > 1 && new Set(w).size >= RUN - 1 && w.join('').length >= 12) out.push(w.join(' '));
    }
    return out;
  };
  const numbers = new Map(); // run of numbers of a public file → file
  for (const f of texts) for (const r of runs([read(f)])) numbers.set(r, f);
  const count = (list, id) => {
    for (const r of runs(list)) if (numbers.has(r)) hits.set(`${numbers.get(r)} ← ${id}`, r);
  };
  const cell = (c) => (typeof c === 'string' ? c : (c?.t ?? ''));
  const look = (v, id) => {
    if (typeof v === 'string') {
      count([v], id);
      const t = squeeze(v.replace(/\n/g, ' '));
      for (let i = 0; i + N <= t.length; i++) {
        const piece = t.slice(i, i + N);
        const f = where.get(piece);
        if (f && /[가-힣]{4}/.test(piece)) hits.set(`${f} ← ${id}`, piece);
      }
    } else if (Array.isArray(v)) v.forEach((x) => look(x, id));
    else if (v && typeof v === 'object') {
      if (Array.isArray(v.rows)) {
        const rows = v.rows.filter(Array.isArray).map((r) => r.map(cell));
        count(rows.flat(), id);
        for (let c = 0; c < Math.max(...rows.map((r) => r.length)); c++) count(rows.map((r) => r[c] ?? ''), id);
      }
      Object.values(v).forEach((x) => look(x, id));
    }
  };
  const stems = new Map(); // piece of a question sentence → the questions that have it
  for (const b of readdirSync(books)) {
    if (!existsSync(path.join(books, b, 'book.json'))) continue;
    const about = JSON.parse(readFileSync(path.join(books, b, 'book.json'), 'utf8'));
    for (const f of texts) for (const name of [about.title, about.pages]) if (name && read(f).includes(name)) problems.push(`${f}: names a book (“${name}”)`);
    const dir = path.join(books, b, 'raw');
    for (const f of existsSync(dir) ? readdirSync(dir) : []) {
      if (!f.endsWith('.json')) continue;
      let raw;
      try {
        raw = JSON.parse(readFileSync(path.join(dir, f), 'utf8'));
      } catch {
        continue; // being written at this moment
      }
      look(raw.groups, `${b}/${f}`);
      for (const { no, stem, ...q } of raw.questions ?? []) {
        compared++;
        look([q.body, q.choices, q.sol, q.tip], `${b}/${f} ${no}`);
        const t = squeeze(stem.replace(/\n/g, ' '));
        for (let i = 0; i + N <= t.length; i++) if (where.has(t.slice(i, i + N))) stems.set(t.slice(i, i + N), new Set([...(stems.get(t.slice(i, i + N)) ?? []), `${b}/${f} ${no}`]));
      }
    }
  }
  // a sentence that several questions share is standard wording ("다음 중 … 옳지 않은 것을 고르시오")
  for (const [piece, ids] of stems) if (ids.size === 1 && /[가-힣]{4}/.test(piece)) hits.set(`${where.get(piece)} ← ${[...ids][0]}`, piece);
  for (const [at, piece] of hits) problems.push(`${at}: repeats a book (“${piece}”)`);
}

if (problems.length) {
  console.error('check-public: NOT safe to publish\n  ' + problems.join('\n  '));
  process.exit(1);
}
console.log(`check-public: ${files.length} files, nothing private${compared ? ` (compared with the text of ${compared} book questions)` : ''}.`);
