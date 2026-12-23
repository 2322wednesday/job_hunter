#!/usr/bin/env node
// Builds the question packs and their index for the private data repository.
//   node scripts/pack/build.mjs [book …]        (no book = all)
// Writes <data>/packs/<book>.jhpack and <data>/index.json. A pack gets a new version only when it changed.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { decodePack, encodePack } from '../../src/pack/format.ts';
import { bookErrors, checkRaw, DATA, listBooks, loadBook, loadTaxonomy, rawFiles, readJson } from './raw.mjs';
import { makePack } from './make.mjs';

const only = process.argv.slice(2);
const tax = loadTaxonomy();
const indexFile = path.join(DATA, 'index.json');
const index = existsSync(indexFile) ? readJson(indexFile) : { format: 'jobhunter.index.v1', packs: [] };
const sha = (b) => createHash('sha256').update(b).digest('hex');
mkdirSync(path.join(DATA, 'packs'), { recursive: true });

for (const id of only.length ? only : listBooks()) {
  const book = loadBook(id);
  const raws = [];
  const wrong = bookErrors(book, id, tax);
  for (const e of wrong) console.error(`book.json: ${e}`);
  let bad = wrong.length;
  for (const f of bad ? [] : rawFiles(id)) {
    const raw = readJson(f);
    const { errors } = await checkRaw(raw, { book, tax, file: f, pictures: false });
    if (errors.length) {
      bad++;
      console.error(`${path.basename(f)}: ${errors.length} errors, e.g. ${errors[0]}`);
    }
    raws.push(raw);
  }
  if (bad) {
    console.error(`${id}: not built (run scripts/pack/check.mjs ${id})`);
    process.exitCode = 1;
    continue;
  }
  const old = index.packs.find((p) => p.id === id);
  const file = `packs/${id}.jhpack`;
  const { pack, binary } = await makePack(book, raws, { version: old?.version ?? 1, tax });
  let bytes = encodePack(pack, binary);
  const same = old && existsSync(path.join(DATA, file)) && sha(bytes) === old.sha256;
  if (old && !same) bytes = encodePack({ ...pack, version: old.version + 1 }, binary);
  if (old && existsSync(path.join(DATA, file))) {
    // records on the phone are keyed by question id: an id that disappears loses its history
    const ids = new Set(pack.questions.map((q) => q.id));
    const lost = decodePack(new Uint8Array(readFileSync(path.join(DATA, file))).buffer).pack.questions.filter((q) => !ids.has(q.id));
    if (lost.length) console.warn(`  WARNING: ${lost.length} questions of v${old.version} are gone: ${lost.slice(0, 10).map((q) => q.id).join(', ')}`);
  }
  const { pack: back } = decodePack(new Uint8Array(bytes).buffer); // never write what the phone would refuse
  const all = book.units.reduce((n, u) => n + u.numbers.length, 0);
  if (back.questions.length < all) console.warn(`  WARNING: ${all - back.questions.length} of ${all} questions are not extracted yet (node scripts/pack/check.mjs ${id} lists them)`);
  if (!same) writeFileSync(path.join(DATA, file), bytes);
  const row = { id, version: back.version, title: back.title, file, bytes: bytes.length, sha256: sha(bytes), questions: back.questions.length };
  index.packs = [...index.packs.filter((p) => p.id !== id), row].sort((a, b) => a.id.localeCompare(b.id));
  console.log(`${id} v${row.version}: ${row.questions} questions, ${Object.keys(back.assets).length} pictures, ${(row.bytes / 1e6).toFixed(1)} MB${same ? ' (unchanged)' : ''}`);
}
writeFileSync(indexFile, JSON.stringify(index, null, 2) + '\n');
