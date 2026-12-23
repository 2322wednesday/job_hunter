// Turns the raw files of one book into a pack: permanent ids, pictures cut and compressed.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { blockImages } from '../../src/pack/format.ts';
import { cut, Page, pageFile } from './image.mjs';
import { DATA, loadTaxonomy, questionId, typeMap } from './raw.mjs';

/** Characters that phones would otherwise draw as colour emoji. */
const EMOJI_LIKE = /([\u2194-\u2199\u21A9\u21AA\u231A\u231B\u23E9-\u23F3\u25AA\u25AB\u25B6\u25C0\u25FB-\u25FE\u2600-\u2604\u260E\u2611\u2614\u2615\u263A\u2640\u2642\u2648-\u2653\u2660\u2663\u2665\u2666\u2668\u267F\u2693\u26A0\u26A1\u26AA\u26AB\u26BD\u26BE\u2702\u2708\u2709\u270F\u2714\u2716\u2733\u2734\u2744\u2747\u2757\u2763\u2764\u27A1\u2934\u2935\u2B05-\u2B07\u2B1B\u2B1C\u2B50\u2B55\u3030\u303D])\uFE0F?(?!\uFE0E)/gu;
const plainSymbols = (v) => {
  if (typeof v === 'string') return v.replace(EMOJI_LIKE, '$1\uFE0E');
  if (Array.isArray(v)) return v.map(plainSymbols);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plainSymbols(x)]));
  return v;
};

const renameImages = (blocks, f) =>
  blocks?.map((b) => {
    if (b.k === 'img') return { ...b, id: f(b.id) };
    if (b.k === 'box') return { ...b, b: renameImages(b.b, f) };
    return b;
  });

/** choice pictures of figure puzzles are printed tiny: shown larger on the phone */
const CHOICE_ZOOM = 1.6;

/** Compressing is slow, and most pictures of a book stay the same from build to build: <data>/cache keeps them. */
const CUTS = path.join(DATA, 'cache');
const RECIPE = createHash('sha1').update(readFileSync(path.join(import.meta.dirname, 'image.mjs'))).digest('hex').slice(0, 8);
async function cutBox(file, { p, box }, kind) {
  const { size, mtimeMs } = statSync(file);
  const key = createHash('sha1').update([RECIPE, file.slice(DATA.length), size, Math.round(mtimeMs), box, kind].join('|')).digest('hex');
  const stored = path.join(CUTS, key.slice(0, 2), key);
  if (existsSync(stored)) {
    const buf = readFileSync(stored);
    const n = buf.readUInt32LE(0);
    return { ...JSON.parse(buf.subarray(4, 4 + n).toString()), bytes: buf.subarray(4 + n) };
  }
  const page = await Page.load(file);
  const { bytes, ...about } = await cut(page, page.snap(box, kind === 'scan' ? { reach: 14, sides: 'tb' } : {}).box, kind);
  const head = Buffer.from(JSON.stringify(about));
  const n = Buffer.alloc(4);
  n.writeUInt32LE(head.length);
  mkdirSync(path.dirname(stored), { recursive: true });
  writeFileSync(`${stored}.${process.pid}`, Buffer.concat([n, head, bytes]));
  renameSync(`${stored}.${process.pid}`, stored); // never half a file, also when two builds run
  return { ...about, bytes };
}

/**
 * raws: parsed raw files (their questions must have passed check.mjs) → { pack, binary }.
 * scans: false leaves the original cut-outs away (quick previews).
 */
export async function makePack(book, raws, { version = 1, scans = true, tax = loadTaxonomy() } = {}) {
  const types = typeMap(tax);
  const pages = path.join(DATA, 'pages', book.pages);
  // names first, in the order of the questions; the pictures are cut afterwards, several at a time
  const jobs = [];
  const byBox = new Map();
  const add = (box, kind, zoom = 1) => {
    const key = `${kind}${zoom}:${box.p}:${box.box}`;
    if (!byBox.has(key)) {
      byBox.set(key, `${kind[0]}${(jobs.length + 1).toString(36)}`);
      jobs.push({ id: byBox.get(key), box, kind, zoom });
    }
    return byBox.get(key);
  };

  const groups = {};
  const questions = [];
  for (const raw of raws) {
    const unit = book.units.find((u) => u.id === raw.unit);
    const names = new Map();
    const choiceIds = new Set(raw.questions.flatMap((q) => q.choices.filter((c) => c.img).map((c) => c.img)));
    for (const [id, box] of Object.entries(raw.img ?? {})) names.set(id, add(box, 'fig', choiceIds.has(id) && box.box[2] - box.box[0] < 200 ? CHOICE_ZOOM : 1));
    const pic = (id) => names.get(id);
    const blocks = (b) => renameImages(b, pic);
    const cuts = (list) => (scans ? (list ?? []).map((b) => add(b, 'scan')) : []);
    const shared = {};
    for (const [id, g] of Object.entries(raw.groups ?? {})) {
      groups[`${raw.unit}/${id}`] = blocks(g.blocks);
      shared[id] = cuts(g.scan);
    }
    for (const q of raw.questions) {
      const scan = [...(q.group ? shared[q.group] : []), ...cuts(q.scan)];
      const solScan = cuts(q.solScan);
      questions.push({
        id: questionId(book.id, raw.unit, q.no),
        type: q.type,
        ...(q.sub && { sub: q.sub }),
        src: { section: unit.section, no: q.no, ...(q.page && { page: q.page }) },
        ...(q.level && { level: q.level }),
        ...(q.group && { group: `${raw.unit}/${q.group}` }),
        stem: q.stem,
        ...(q.fix && { fix: q.fix }),
        ...(q.body?.length && { body: blocks(q.body) }),
        choices: q.choices.map((c) => (c.img ? { img: pic(c.img), alt: c.alt } : { t: c.t })),
        answer: q.answer,
        sol: blocks(q.sol),
        ...(q.tip?.length && { tip: blocks(q.tip) }),
        ...(q.note && { note: q.note }),
        ...(scan.length && { scan }),
        ...(solScan.length && { solScan }),
      });
    }
  }
  const queue = jobs.toSorted((a, b) => a.box.p - b.box.p); // page by page: the decoded page is used again
  const worker = async () => {
    for (let j = queue.shift(); j; j = queue.shift()) j.cut = await cutBox(pageFile(pages, j.box.p), j.box, j.kind);
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  const assets = {};
  const chunks = [];
  let size = 0;
  for (const { id, cut: c, zoom } of jobs) {
    assets[id] = { o: size, l: c.bytes.length, w: Math.round(c.w * zoom), h: Math.round(c.h * zoom), m: c.mime };
    chunks.push(c.bytes);
    size += c.bytes.length;
  }

  // printed order: units as in book.json, questions as numbered there
  const place = new Map(book.units.flatMap((u, i) => u.numbers.map((n, j) => [questionId(book.id, u.id, n), i * 1000 + j])));
  questions.sort((a, b) => place.get(a.id) - place.get(b.id));

  const usedTypes = new Set(questions.map((q) => q.type));
  const areas = tax.areas.map((a) => ({ ...a, types: a.types.filter((t) => usedTypes.has(t.id)) })).filter((a) => a.types.length);
  const have = new Set(questions.map((q) => q.id));
  const exams = book.units
    .filter((u) => u.exam)
    .map((u) => ({ id: `${book.id}-${u.id}`, title: u.exam.title, area: u.exam.area, minutes: u.exam.minutes, qids: u.numbers.map((n) => questionId(book.id, u.id, n)).filter((id) => have.has(id)) }))
    .filter((e) => e.qids.length);
  const pack = plainSymbols({ format: 'jobhunter.pack.v1', id: book.id, version, title: book.title, short: book.short, areas, groups, questions, ...(exams.length && { exams }), assets });
  for (const q of pack.questions) if (!types.has(q.type)) throw new Error(`${q.id}: unknown type ${q.type}`);
  for (const id of [...pack.questions.flatMap((q) => [...blockImages(q.body), ...blockImages(q.sol)]), ...Object.values(pack.groups).flatMap(blockImages)]) if (!assets[id]) throw new Error(`picture ${id} is missing`);
  return { pack, binary: Buffer.concat(chunks) };
}
