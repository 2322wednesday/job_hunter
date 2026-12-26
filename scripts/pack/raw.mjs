// Extracted question files ("raw" files) and everything the pack scripts know about them.
//
//   <data>/taxonomy.json              areas and types shared by all books
//   <data>/books/<book>/book.json     title, page folder, units (with the answer key found separately)
//   <data>/books/<book>/raw/*.json    the extracted questions, one file per unit or part of a unit
//   <data>/pages/<folder>/pNNN.png    the page pictures exactly as they are in the PDF
//
// See docs/EXTRACTION.md for the format and the procedure.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { valueOf } from '../../src/lib/chart.ts';
import { richErrors, richPlain } from '../../src/lib/rich.ts';
import { blockImages, blockTexts } from '../../src/pack/format.ts';
import { Page, pageFile, READ_H } from './image.mjs';

export const ROOT = path.resolve(import.meta.dirname, '../..');
export const DATA = path.resolve(process.env.PACK_DATA ?? path.join(ROOT, 'pack-data'));

export const readJson = (f) => JSON.parse(readFileSync(f, 'utf8'));
export const bookDir = (book) => path.join(DATA, 'books', book);
export const loadBook = (book) => readJson(path.join(bookDir(book), 'book.json'));
export const loadTaxonomy = () => readJson(path.join(DATA, 'taxonomy.json'));
export const listBooks = () => readdirSync(path.join(DATA, 'books')).filter((b) => existsSync(path.join(bookDir(b), 'book.json')));
export const rawFiles = (book) => {
  const dir = path.join(bookDir(book), 'raw');
  return existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .sort()
        .map((f) => path.join(dir, f))
    : [];
};
export const typeMap = (tax) => new Map(tax.areas.flatMap((a) => a.types.map((t) => [t.id, { area: a, type: t }])));
export const questionId = (book, unit, no) => `${book}-${unit}-${no}`;

const cell = (c) => (typeof c === 'string' ? c : `${c.t}${c.cs || c.rs ? ` {${c.cs ?? 1}×${c.rs ?? 1}}` : ''}`);
const tableLines = (b, pad) => [[b.title, b.unit].filter(Boolean).join('  '), ...(b.head ?? []).map((r) => `# ${r.map(cell).join(' | ')}`), ...b.rows.map((r) => `  ${r.map(cell).join(' | ')}`), b.note].filter(Boolean).map((l) => pad + l);
/** Blocks as plain text, for reading in a terminal. */
export const blockLines = (blocks, pad = '  ') =>
  (blocks ?? []).flatMap((b) => {
    switch (b.k) {
      case 'p':
        return [pad + b.t.replaceAll('\n', `\n${pad}`)];
      case 'box':
        return [`${pad}┌ ${b.title ?? ''}`, ...blockLines(b.b, `${pad}│ `), `${pad}└`];
      case 'list':
        return b.items.map((i) => `${pad}${i.m ?? '•'} ${i.t.replaceAll('\n', `\n${pad}   `)}`);
      case 'table':
        return tableLines(b, pad);
      case 'grid':
        return b.rows.map((r) => pad + r.map((c) => c.padEnd(5)).join(' '));
      case 'img':
        return [`${pad}[picture ${b.id}: ${b.title ? `${b.title} — ` : ''}${b.alt}]`, ...(b.data ? tableLines(b.data, `${pad}  `) : [])];
      case 'chart':
        return tableLines({ ...b, title: `[chart, ${b.kind}] ${b.title ?? ''}`, head: [['', ...b.x]], rows: b.series.map((s) => [s.name, ...s.v]) }, pad);
    }
  });

const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v) => typeof v === 'string';

/** What is missing or wrong in a book.json (docs/EXTRACTION.md, "book.json"); [] = fine. */
export function bookErrors(book, id, tax) {
  const errors = [];
  if (book.id !== id || !/^[a-z\d]{2,8}$/.test(id)) errors.push(`"id" must be the name of the folder: 2-8 small letters or digits`);
  for (const k of ['title', 'short', 'pages']) if (!str(book[k]) || !book[k].trim()) errors.push(`"${k}" is missing`);
  if (!Array.isArray(book.units) || !book.units.length) return [...errors, '"units" is missing'];
  const seen = new Set();
  for (const u of book.units) {
    const at = `unit ${u.id}`;
    if (!str(u.id) || !/^[a-z\d]+$/.test(u.id)) errors.push(`${at}: "id" must be small letters and digits`);
    if (seen.has(u.id)) errors.push(`${at}: used twice`);
    seen.add(u.id);
    for (const k of ['section', 'q', 'sol', 'about']) if (!str(u[k])) errors.push(`${at}: "${k}" is missing`);
    if (!Array.isArray(u.numbers) || !u.numbers.length || !u.numbers.every(str) || new Set(u.numbers).size < u.numbers.length) errors.push(`${at}: "numbers" must list each printed number once, as text`);
    else if (!str(u.key) || !/^[1-9?]+$/.test(u.key) || u.key.length !== u.numbers.length) errors.push(`${at}: "key" needs one digit per question (${u.numbers.length}), "?" where the book prints no answer`);
    if (u.exam && !(str(u.exam.title) && u.exam.minutes > 0 && tax.areas.some((a) => a.id === u.exam.area))) errors.push(`${at}: "exam" needs title, area (an id of taxonomy.json) and minutes`);
  }
  return errors;
}

// ---------------------------------------------------------------- blocks
const KEYS = {
  p: ['t', 'a'],
  box: ['title', 'b'],
  list: ['items'],
  table: ['title', 'unit', 'head', 'rows', 'note'],
  grid: ['rows'],
  img: ['id', 'alt', 'title', 'data'],
  chart: ['kind', 'flat', 'title', 'unit', 'note', 'x', 'series'],
};

function checkTable(b, at, err) {
  const rows = [...(b.head ?? []), ...(b.rows ?? [])];
  if (!Array.isArray(b.rows) || !b.rows.length || !rows.every(Array.isArray)) return err(`${at}: a table needs rows (arrays of cells)`);
  const taken = []; // taken[r][c] by a rowspan from above
  const widths = rows.map((cells, r) => {
    let c = 0;
    taken[r] ??= [];
    for (const cell of cells) {
      if (!str(cell) && !(isObj(cell) && str(cell.t))) return err(`${at}: row ${r + 1} has a cell that is neither text nor {t, …}`), 0;
      if (isObj(cell)) for (const k of Object.keys(cell)) if (!['t', 'cs', 'rs', 'h', 'a'].includes(k)) err(`${at}: unknown cell key "${k}"`);
      while (taken[r][c]) c++;
      const cs = cell.cs ?? 1;
      const rs = cell.rs ?? 1;
      for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) (taken[r + i] ??= [])[c + j] = true;
      c += cs;
    }
    while (taken[r][c]) c++;
    return c;
  });
  if (taken.length > rows.length) err(`${at}: a rowspan reaches below the last row`);
  if (new Set(widths).size > 1) err(`${at}: rows have different widths (${widths.join(', ')} columns) — check colspans/rowspans and missing cells`);
}

const CHARTS = ['line', 'bar', 'pie', 'points', 'stack'];
/** A chart that the app draws (src/components/Chart.tsx): only in questions with changed numbers. */
function checkChart(b, at, err) {
  if (!CHARTS.includes(b.kind)) err(`${at}: kind must be one of ${CHARTS.join(', ')}`);
  if (!(Array.isArray(b.x) && b.x.length && b.x.every(str))) return err(`${at}: x must be a list of names`);
  if (!(Array.isArray(b.series) && b.series.length && b.series.every((s) => isObj(s) && str(s.name) && Array.isArray(s.v)))) return err(`${at}: series must be a list of {name, v}`);
  for (const s of b.series) {
    if (s.v.length !== b.x.length) err(`${at}: "${s.name}" has ${s.v.length} values for ${b.x.length} places`);
    // nothing, or a dash: there is no value
    for (const t of s.v) if (!str(t) || (!/^[−–-]?$/.test(t) && valueOf(t) === null)) err(`${at}: ${JSON.stringify(t)} is no value`);
  }
  if (b.series.length > 6 || (b.kind === 'pie' && b.x.length > 6)) err(`${at}: more parts than there are colours`);
  if (b.kind === 'points' && b.series.length !== 2) err(`${at}: a chart of points needs two series`);
}

export function checkBlocks(blocks, at, err) {
  if (!Array.isArray(blocks)) return err(`${at}: must be a list of blocks`);
  blocks.forEach((b, i) => {
    const here = `${at}[${i}]`;
    if (!isObj(b) || !KEYS[b.k]) return err(`${here}: unknown block ${JSON.stringify(b)?.slice(0, 60)}`);
    for (const k of Object.keys(b)) if (k !== 'k' && !KEYS[b.k].includes(k)) err(`${here}: unknown key "${k}" in a "${b.k}" block`);
    if (b.k === 'p' && !str(b.t)) err(`${here}: p needs t`);
    if (b.k === 'box') checkBlocks(b.b, `${here}.b`, err);
    if (b.k === 'list' && !(Array.isArray(b.items) && b.items.length && b.items.every((x) => isObj(x) && str(x.t)))) err(`${here}: list items must be {m?, t}`);
    if (b.k === 'table') checkTable(b, here, err);
    if (b.k === 'chart') checkChart(b, here, err);
    if (b.k === 'grid' && !(Array.isArray(b.rows) && b.rows.every((r) => Array.isArray(r) && r.every(str)))) err(`${here}: grid rows must be lists of strings`);
    if (b.k === 'img') {
      if (!str(b.id)) err(`${here}: img needs an id`);
      if (!str(b.alt) || b.alt.trim().length < 4) err(`${here}: img needs a real alt text`);
      if (b.data) checkTable(b.data, `${here}.data`, err);
    }
  });
}

// ---------------------------------------------------------------- one raw file
const BAD_TEXT = [
  [/\uFFFD/, 'unreadable character'],
  [/ {2,}/, 'double space'],
  [/^\s|\s$/, 'space at the start or end'],
  [/<\/?[a-z]+>/i, 'HTML tag'],
  [/\$\$/, 'display math ($$)'],
  [/\\n/, 'a literal \\n (use a real line break in JSON: "\\n" once)'],
];

function* boxes(raw) {
  for (const [id, c] of Object.entries(raw.img ?? {})) yield { name: `img.${id}`, c, kind: 'fig' };
  for (const [id, g] of Object.entries(raw.groups ?? {})) for (const [i, c] of (g.scan ?? []).entries()) yield { name: `group ${id} scan[${i}]`, c, kind: 'scan' };
  for (const q of raw.questions ?? []) {
    for (const [i, c] of (q.scan ?? []).entries()) yield { name: `${q.no} scan[${i}]`, c, kind: 'scan' };
    for (const [i, c] of (q.solScan ?? []).entries()) yield { name: `${q.no} solScan[${i}]`, c, kind: 'scan' };
  }
}

/** → { errors, warnings } of one raw file; `pictures: false` skips looking at the pages */
export async function checkRaw(raw, { book, tax, file = '', pictures = true }) {
  const errors = [];
  const warnings = [];
  const err = (m) => void errors.push(m);
  const warn = (m) => void warnings.push(m);
  if (!isObj(raw) || !Array.isArray(raw.questions)) return { errors: ['the file must be {unit, questions: [...]}'], warnings };
  const unit = book.units.find((u) => u.id === raw.unit);
  if (!unit) err(`unknown unit "${raw.unit}" (see book.json)`);
  if (file && !(path.basename(file) === `${raw.unit}.json` || path.basename(file).startsWith(`${raw.unit}.`))) err(`file name must start with the unit id "${raw.unit}"`);
  for (const k of Object.keys(raw)) if (!['unit', 'questions', 'groups', 'img', 'notes'].includes(k)) err(`unknown top-level key "${k}"`);

  const types = typeMap(tax);
  const used = new Set();
  const useImages = (ids) => ids.forEach((id) => used.add(id));
  const texts = (at, list) => {
    for (const t of list) {
      for (const e of richErrors(t)) err(`${at}: ${e} in "${t.slice(0, 60)}"`);
      for (const [re, what] of BAD_TEXT) if (re.test(t)) warn(`${at}: ${what} in "${t.slice(0, 60)}"`);
    }
  };

  for (const [id, g] of Object.entries(raw.groups ?? {})) {
    checkBlocks(g.blocks, `group ${id}`, err);
    if (Array.isArray(g.blocks)) {
      texts(`group ${id}`, blockTexts(g.blocks));
      useImages(blockImages(g.blocks));
    }
    if (!g.scan?.length) err(`group ${id}: scan is missing`);
    if (!raw.questions.some((q) => q.group === id)) err(`group ${id}: no question uses it`);
  }

  const seen = new Set();
  for (const q of raw.questions) {
    const at = `Q${q.no}`;
    for (const k of Object.keys(q)) if (!['no', 'page', 'type', 'sub', 'level', 'group', 'stem', 'body', 'choices', 'answer', 'sol', 'tip', 'scan', 'solScan', 'flag', 'fix', 'note'].includes(k)) err(`${at}: unknown key "${k}"`);
    if (!str(q.no) || !/^[\w-]+$/.test(q.no)) err(`${at}: "no" must be the printed number as text`);
    if (seen.has(q.no)) err(`${at}: number used twice`);
    seen.add(q.no);
    if (!types.has(q.type)) err(`${at}: unknown type "${q.type}" (see taxonomy.json)`);
    else {
      const subs = types.get(q.type).type.subs;
      if (subs && !subs.includes(q.sub)) err(`${at}: sub must be one of ${subs.join(' | ')}`);
      if (!subs && q.sub !== undefined) err(`${at}: type "${q.type}" has no subs — leave sub out`);
    }
    if (q.level !== undefined && ![1, 2, 3].includes(q.level)) err(`${at}: level must be 1, 2 or 3`);
    if (q.group !== undefined && !raw.groups?.[q.group]) err(`${at}: group "${q.group}" is not in groups`);
    if (!str(q.stem) || q.stem.length < 4) err(`${at}: stem is missing`);
    if (/^\s*(\d+[.)]|\[\d+)/.test(q.stem ?? '')) warn(`${at}: the stem starts with a number — leave the question number out`);
    if (q.body !== undefined) checkBlocks(q.body, `${at} body`, err);
    checkBlocks(q.sol, `${at} sol`, err);
    if (Array.isArray(q.sol) && !q.sol.length) err(`${at}: sol is empty`);
    if (q.tip !== undefined) checkBlocks(q.tip, `${at} tip`, err);
    for (const k of ['fix', 'note']) if (q[k] !== undefined) str(q[k]) && q[k].trim() ? texts(`${at} ${k}`, [q[k]]) : err(`${at}: ${k} must be a text`);
    if (!Array.isArray(q.choices) || q.choices.length < 2) err(`${at}: choices are missing`);
    else {
      if (q.choices.length !== 5) warn(`${at}: ${q.choices.length} choices (5 expected)`);
      q.choices.forEach((c, i) => {
        if (isObj(c) && str(c.t)) {
          texts(`${at} choice ${i + 1}`, [c.t]);
          if (/^[①-⑳]/.test(c.t)) err(`${at} choice ${i + 1}: leave out the circled number`);
          if (!c.t.trim()) err(`${at} choice ${i + 1}: empty`);
        } else if (isObj(c) && str(c.img)) {
          used.add(c.img);
          if (!str(c.alt) || c.alt.length < 2) err(`${at} choice ${i + 1}: alt is missing`);
        } else err(`${at} choice ${i + 1}: must be {t} or {img, alt}`);
      });
      const plain = q.choices.map((c) => (c.t === undefined ? c.img : richPlain(c.t)));
      if (new Set(plain).size < plain.length) warn(`${at}: two choices are the same`);
      if (!Number.isInteger(q.answer) || q.answer < 1 || q.answer > q.choices.length) err(`${at}: answer must be 1-${q.choices.length}`);
    }
    const blocks = [q.body, q.sol, q.tip].filter(Array.isArray).flat();
    try {
      texts(at, [q.stem ?? '', ...blockTexts(blocks)]);
      useImages(blockImages(blocks));
    } catch {
      /* already reported by checkBlocks */
    }
    const all = JSON.stringify([q.body, raw.groups?.[q.group]?.blocks]);
    if (/보기[>〉]/.test(q.stem ?? '') && !/보기/.test(all)) warn(`${at}: the stem mentions <보기> but no box is titled 보기`);
    if (!q.scan?.length && !q.group) err(`${at}: scan is missing`);
    if (!q.solScan?.length) warn(`${at}: solScan is missing`);
    const key = unit?.key?.[unit.numbers.indexOf(q.no)];
    if (key === '?') {
      if (!q.flag) warn(`${at}: the book prints no answer — say in "flag" how the answer was found`); // worked out by hand
    } else if (key && String(q.answer) !== key) err(`${at}: answer ${q.answer} but the printed answer key says ${key}`);
  }
  if (unit) {
    const extra = [...seen].filter((n) => !unit.numbers.includes(n));
    if (extra.length) err(`numbers not in this unit: ${extra.join(', ')} (expected like ${unit.numbers.slice(0, 3).join(', ')})`);
  }

  for (const id of used) if (!raw.img?.[id]) err(`picture "${id}" is used but has no box in img`);
  for (const id of Object.keys(raw.img ?? {})) if (!used.has(id)) warn(`img.${id} is never used`);

  for (const { name, c, kind } of boxes(raw)) {
    if (!isObj(c) || !Number.isInteger(c.p) || !Array.isArray(c.box) || c.box.length !== 4 || !c.box.every(Number.isFinite)) {
      err(`${name}: must be {p: page, box: [x0,y0,x1,y1]}`);
      continue;
    }
    if (c.box[0] >= c.box[2] || c.box[1] >= c.box[3] || c.box[3] > READ_H + 5) err(`${name}: box ${c.box} is not [left, top, right, bottom] in page pixels`);
    const f = pageFile(path.join(DATA, 'pages', book.pages), c.p);
    if (!existsSync(f)) err(`${name}: page ${c.p} does not exist`);
    else if (pictures) for (const w of (await Page.load(f)).snap(c.box, kind === 'scan' ? { reach: 14, sides: 'tb' } : {}).warn) (kind === 'fig' ? err : warn)(`${name} (p${c.p} ${c.box}): ${w}`);
  }
  return { errors, warnings };
}
