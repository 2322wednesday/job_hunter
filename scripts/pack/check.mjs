#!/usr/bin/env node
// Checks extracted question files. Usage: node scripts/pack/check.mjs <book> [file.json …]   (no file = all)
import path from 'node:path';
import { bookErrors, checkRaw, loadBook, loadTaxonomy, rawFiles, readJson } from './raw.mjs';

const [bookId, ...files] = process.argv.slice(2);
if (!bookId) {
  console.error('usage: node scripts/pack/check.mjs <book> [file.json …]');
  process.exit(2);
}
const book = loadBook(bookId);
const tax = loadTaxonomy();
const wrong = bookErrors(book, bookId, tax);
if (wrong.length) {
  console.log(`✗ book.json\n${wrong.map((e) => `    error  ${e}`).join('\n')}`);
  process.exit(1);
}
let bad = 0;
const have = new Map();
for (const f of files.length ? files : rawFiles(bookId)) {
  let raw;
  try {
    raw = readJson(f);
  } catch (e) {
    console.log(`✗ ${path.basename(f)}: not valid JSON — ${e.message}`);
    bad++;
    continue;
  }
  const { errors, warnings } = await checkRaw(raw, { book, tax, file: f });
  for (const q of raw.questions ?? []) have.set(`${raw.unit}/${q.no}`, (have.get(`${raw.unit}/${q.no}`) ?? 0) + 1);
  bad += errors.length;
  console.log(`${errors.length ? '✗' : '✓'} ${path.basename(f)}: ${raw.questions?.length ?? 0} questions, ${errors.length} errors, ${warnings.length} warnings`);
  for (const e of errors) console.log(`    error  ${e}`);
  for (const w of warnings) console.log(`    warn   ${w}`);
}
if (!files.length) {
  const missing = book.units.flatMap((u) => u.numbers.filter((n) => !have.has(`${u.id}/${n}`)).map((n) => `${u.id}/${n}`));
  const twice = [...have].filter(([, n]) => n > 1).map(([k]) => k);
  if (missing.length) console.log(`missing ${missing.length} of ${book.units.reduce((n, u) => n + u.numbers.length, 0)} questions: ${missing.slice(0, 80).join(' ')}${missing.length > 80 ? ' …' : ''}`);
  else console.log('every question of the book is there');
  if (twice.length) {
    console.log(`extracted twice: ${twice.join(' ')}`);
    bad++;
  }
}
process.exit(bad ? 1 : 0);
