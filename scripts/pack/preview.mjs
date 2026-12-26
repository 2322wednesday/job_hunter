#!/usr/bin/env node
// Pictures of extracted questions as the phone shows them, next to the original scans.
//   node scripts/pack/preview.mjs --build                         (once after the app's components changed)
//   node scripts/pack/preview.mjs <book> <raw.json> --out <dir> [--no 01,02,…] [--blind]
// --blind leaves out answers, solutions and scans, for solving the questions independently; pictures are repeated
// enlarged beside the phone view.
// Writes <dir>/<file>_1.png, _2.png, … (1500 px wide, at most 1500 px high) and prints which questions are on each.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { encodePack } from '../../src/pack/format.ts';
import { chrome } from '../app.mjs';
import { makePack } from './make.mjs';
import { loadBook, readJson, ROOT } from './raw.mjs';

const DIST = path.join(ROOT, 'node_modules/.cache/pack-preview');
const { values: opt, positionals } = parseArgs({ allowPositionals: true, options: { build: { type: 'boolean' }, out: { type: 'string', default: '.' }, no: { type: 'string' }, blind: { type: 'boolean' } } });

if (opt.build || !existsSync(path.join(DIST, 'index.html'))) {
  const { build } = await import('vite');
  const { default: react } = await import('@vitejs/plugin-react');
  const fresh = `${DIST}-${process.pid}`; // built aside and swapped in: others may be using the old one
  await build({ configFile: false, root: path.join(import.meta.dirname, 'preview'), publicDir: path.join(ROOT, 'public'), base: '/', plugins: [react()], logLevel: 'warn', build: { outDir: fresh, emptyOutDir: true, target: 'es2022' } });
  if (existsSync(DIST)) renameSync(DIST, `${fresh}-old`);
  renameSync(fresh, DIST);
  rmSync(`${fresh}-old`, { recursive: true, force: true });
  if (!positionals.length) process.exit(0);
}

const [bookId, file] = positionals;
if (!file) {
  console.error('usage: node scripts/pack/preview.mjs <book> <raw.json> --out <dir> [--no 01,02] [--blind]');
  process.exit(2);
}
const book = loadBook(bookId);
const raw = readJson(file);
const want = opt.no?.split(',').map((s) => s.trim());
const part = want ? { ...raw, questions: raw.questions.filter((q) => want.includes(q.no)) } : raw;
if (want) {
  part.groups = Object.fromEntries(Object.entries(raw.groups ?? {}).filter(([id]) => part.questions.some((q) => q.group === id)));
  const text = JSON.stringify([part.groups, part.questions]);
  part.img = Object.fromEntries(Object.entries(raw.img ?? {}).filter(([id]) => text.includes(`"${id}"`)));
}
const { pack, binary } = await makePack(book, [part]);
const bytes = Buffer.from(encodePack(pack, binary));

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png' };
const { chromium } = await import('playwright-core');
const browser = await chromium.launch({ executablePath: chrome() });
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 1500 } });
  page.on('pageerror', (e) => console.error('page error:', e.message));
  // no server: the page and the pack are handed over from here
  await page.route('**/*', (r) => {
    const p = new URL(r.request().url()).pathname;
    if (p === '/pack.jhpack') return r.fulfill({ body: bytes, contentType: 'application/octet-stream' });
    const f = path.join(DIST, p === '/' ? 'index.html' : p);
    return existsSync(f) ? r.fulfill({ body: readFileSync(f), contentType: MIME[path.extname(f)] ?? 'application/octet-stream' }) : r.fulfill({ status: 404, body: '' });
  });
  await page.goto(`http://preview.local/?ids=${pack.questions.map((q) => q.id).join(',')}${opt.blind ? '&blind=1' : ''}`);
  await page.waitForFunction(() => document.title === 'ready');
  await page.waitForFunction((n) => document.querySelectorAll('.sheet-row').length === n && [...document.images].every((i) => i.src && i.complete), pack.questions.length);
  await page.evaluate(() => document.fonts.ready);
  const rows = await page.$$eval('.sheet-row', (els) => els.map((e) => ({ id: e.id, y: Math.floor(e.getBoundingClientRect().top + scrollY), b: Math.ceil(e.getBoundingClientRect().bottom + scrollY) })));
  const shot = await page.screenshot({ fullPage: true });
  const total = (await sharp(shot).metadata()).height;
  mkdirSync(opt.out, { recursive: true });
  const name = path.basename(file, '.json');
  // a tall question is cut where all columns are empty, not through a line of text
  const { data: grey, info: g } = await sharp(shot).greyscale().raw().toBuffer({ resolveWithObject: true });
  const quiet = (y) => {
    const row = grey.subarray(y * g.width, (y + 1) * g.width);
    let edges = 0;
    for (let x = 24; x < g.width - 24; x++) if (Math.abs(row[x] - row[x - 1]) > 24) edges++;
    return edges;
  };
  const cutAt = (from, to) => {
    let best = to;
    let least = Infinity;
    for (let y = to; y > to - 260 && y > from + 300; y--) {
      const e = quiet(y);
      if (e < least) [best, least] = [y, e];
      if (e <= 8) break; // only the frames of the columns
    }
    return best;
  };
  const cuts = [];
  for (const r of rows) {
    const last = cuts.at(-1);
    if (last && r.b - last.y <= 1500) Object.assign(last, { b: r.b, ids: [...last.ids, r.id] });
    else
      for (let y = r.y, b; y < r.b - 4; y = b) {
        b = r.b - y <= 1500 ? r.b : cutAt(y, y + 1500);
        cuts.push({ y, b, ids: [r.id + (y > r.y ? ' (cont.)' : '')] });
      }
  }
  for (const [i, c] of cuts.entries()) {
    const out = path.join(opt.out, `${name}${opt.blind ? '_blind' : ''}_${i + 1}.png`);
    await sharp(shot).extract({ left: 0, top: c.y, width: 1500, height: Math.min(c.b, total) - c.y }).png({ compressionLevel: 6 }).toFile(out);
    console.log(`${out}: ${c.ids.join(', ')}`);
  }
} finally {
  await browser.close();
}
