#!/usr/bin/env node
// Builds the file of number-changed questions and quick solutions (docs/TWINS.md).
//   node scripts/pack/twins.mjs              <data>/twins/**/*.py → <data>/packs/twins.json, and its row in <data>/index.json
//   node scripts/pack/twins.mjs --sample     scripts/pack/twins/sample.py → src/content/sample.twins.json
//   node scripts/pack/twins.mjs [--sample] --check    writes nothing: is the file what its source gives today?
//   node scripts/pack/twins.mjs --find <id> <key>    what the learner saw who reported "<id> · 숫자 바꿈 <key>" (an older
//                                            file: git show <commit>:packs/twins.json in the data folder, then --in <file>)
// The file gets a new version only when it changed. Texts are checked like those of the packs.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual, parseArgs, promisify } from 'node:util';
import path from 'node:path';
import { richErrors } from '../../src/lib/rich.ts';
import { blockImages, blockTexts, decodePack } from '../../src/pack/format.ts';
import { decodeTwins, gistOf, keyOf, packTwins, TWINS_ID, withNumbers } from '../../src/pack/twins.ts';
import { blockLines, checkBlocks, DATA, readJson, ROOT } from './raw.mjs';

const { values: opt, positionals } = parseArgs({ allowPositionals: true, options: { sample: { type: 'boolean' }, check: { type: 'boolean' }, find: { type: 'boolean' }, in: { type: 'string' } } });
const sample = opt.sample || (opt.find && positionals[0]?.startsWith('sample-'));
const target = sample ? path.join(ROOT, 'src/content/sample.twins.json') : path.join(DATA, 'packs/twins.json');
const modules = sample ? [path.join(ROOT, 'scripts/pack/twins/sample.py')] : globSync('twins/**/*.py', { cwd: DATA }).sort().map((f) => path.join(DATA, f));
const index = sample ? { packs: [] } : readJson(path.join(DATA, 'index.json'));

/** the questions as printed */
const printed = new Map();
const books = sample ? [readJson(path.join(ROOT, 'src/content/sample.json'))] : index.packs.map((p) => decodePack(new Uint8Array(readFileSync(path.join(DATA, p.file))).buffer).pack);
for (const p of books) for (const q of p.questions) printed.set(q.id, { ...q, ...(q.group && { shared: p.groups[q.group] }) });

if (opt.find) {
  const [id, key] = positionals;
  const { questions } = decodeTwins(new Uint8Array(readFileSync(opt.in ?? target)).buffer);
  const q = printed.get(id) && withNumbers(printed.get(id), new Map(Object.entries(questions)), Number(key));
  if (!q) {
    console.error(`${id} has no version ${key} in ${opt.in ?? target}`);
    process.exit(1);
  }
  const x = q.quick && [`  quick: ${q.quick.ways.join(', ')}`, ...[q.quick.sift, ...q.quick.steps, ...(q.quick.tests ?? []).map((t) => `${t.m} ${t.ok ? '○' : '×'} ${t.t}`), q.quick.tip].filter(Boolean).map((t) => `  quick > ${typeof t === 'string' ? t : JSON.stringify(t)}`)];
  console.log([q.stem, ...blockLines([...(q.shared ?? []), ...(q.body ?? [])]), ...q.choices.map((c, i) => `${'①②③④⑤'[i]} ${c.t ?? c.alt}`), `answer ${q.answer}`, ...blockLines(q.sol, '  > '), ...blockLines(q.tip, '  tip > '), ...[q.fix, q.note].filter(Boolean), ...(x ?? [])].join('\n'));
  process.exit(0);
}

const run = promisify(execFile);
const { stdout } = await run('python3', [path.join(ROOT, 'scripts/pack/twins/run.py'), 'json', '--quick', ...modules], { maxBuffer: 1 << 30 }).catch((e) => {
  console.error(e.stderr || e.message);
  process.exit(1);
});
/** versions of every question, and the quick solutions with the numbers of the book */
const { versions: all, quick } = JSON.parse(stdout);
const made = Object.entries(all);

const METHODS = new Set(readJson(path.join(ROOT, 'src/content/methods.json')).map((m) => m.name));
const quickTexts = (x) => [x.sift, x.tip, ...x.steps.flatMap((s) => (typeof s === 'string' ? s : s.k === 'lever' ? [...s.ends, s.mid].flatMap((e) => [e.n, e.v]) : blockTexts([s]))), ...(x.tests ?? []).map((t) => t.t)].filter((t) => t !== undefined);
function checkQuick(x, bad) {
  for (const w of x.ways) if (!METHODS.has(w)) bad(`no method ${w} in src/content/methods.json`);
  checkBlocks(x.steps.filter((s) => typeof s !== 'string' && s.k !== 'lever'), 'quick', bad);
  for (const t of quickTexts(x)) for (const e of richErrors(t)) bad(`${e} in "${t.slice(0, 60)}"`);
}

/** The order in which the versions are asked: two in a row never have the same right answer, the last and the first
 *  neither, as far as there are enough answers. `answers`: those of every question on the table, version by version. */
function inTurn(answers) {
  const n = answers[0].length;
  const clash = (a, b) => answers.reduce((s, l) => s + (l[a] === l[b]), 0);
  let best = { cost: Infinity };
  const walk = (order, cost) => {
    if (cost >= best.cost) return;
    if (order.length === n) {
      const all = cost + clash(order.at(-1), order[0]);
      if (all < best.cost) best = { order: [...order], cost: all };
      return;
    }
    for (let i = 0; i < n && best.cost > 0; i++) if (!order.includes(i)) walk([...order, i], cost + (order.length ? clash(order.at(-1), i) : 0));
  };
  walk([], 0);
  return best;
}
const answersOf = (versions) => versions.map((v) => gistOf({ answer: v.answer, choices: v.choices.map((t) => (v.graphs ? { alt: t } : { t })) }));
const onTable = Map.groupBy(made, ([id, versions]) => versions[0].joint ?? id);

const problems = [];
const questions = {};
const twice = [];
for (const [id, versions] of made) {
  const q = printed.get(id);
  const bad = (m) => problems.push(`${id}: ${m}`);
  if (!q) {
    bad('no such question');
    continue;
  }
  const pictures = new Set([...blockImages(q.shared), ...blockImages(q.body), ...blockImages(q.sol), ...blockImages(q.tip)]);
  // questions on the same table have the same key for versions that belong together (run.py: joint)
  const turns = inTurn(onTable.get(versions[0].joint ?? id).map(([, v]) => answersOf(v)));
  if (turns.cost) twice.push(id);
  const list = turns.order.map((i) => versions[i]).map(({ answer, joint, quick, ...text }) => ({ key: keyOf(joint ?? JSON.stringify([answer, text])), answer, text: { ...text, ...(quick && { quick }) } }));
  for (const { answer, text } of list) {
    const blocks = ['shared', 'body', 'sol', 'tip', 'graphs'].flatMap((k) => {
      if (text[k]) checkBlocks(text[k], k, bad);
      return text[k] ?? [];
    });
    for (const t of [text.stem, ...text.choices, text.fix, text.note, ...blockTexts(blocks)]) if (t !== undefined) for (const e of richErrors(t)) bad(`${e} in "${t.slice(0, 60)}"`);
    if (text.quick) checkQuick(text.quick, bad);
    for (const i of blockImages(blocks)) if (!pictures.has(i)) bad(`picture ${i} does not belong to the question`);
    for (const k of ['shared', 'body']) if (q[k] && !text[k]) bad(`a version without the ${k} of the question`);
    if (q.choices.some((c) => c.img) !== !!text.graphs) bad(text.graphs ? 'charts as choices, where the book has text' : 'no charts for the pictures that are choices');
    if (text.choices.length !== q.choices.length) bad(`${text.choices.length} choices, the book has ${q.choices.length}`);
    if (new Set(text.choices).size < text.choices.length) bad(`two choices are the same: ${text.choices.join(' / ')}`);
    if (!(answer >= 1 && answer <= text.choices.length)) bad(`answer ${answer}`);
  }
  questions[id] = packTwins(list);
  // what the phone will show is what was made
  const twins = new Map([[id, questions[id]]]);
  for (const { key, answer, text } of list) {
    const back = withNumbers(q, twins, key);
    const same = back.answer === answer && isDeepStrictEqual(back.choices, text.choices.map((t, i) => (text.graphs ? { chart: text.graphs[i], alt: t } : { t }))) && ['stem', 'body', 'shared', 'sol', 'tip', 'fix', 'note', 'quick'].every((k) => isDeepStrictEqual(back[k], text[k]));
    if (!same) bad(`version ${key} does not come back as it was`);
  }
}
for (const [id, x] of Object.entries(quick)) {
  if (!printed.has(id)) problems.push(`${id}: no such question`);
  checkQuick(x, (m) => problems.push(`${id}: ${m}`));
}
if (problems.length) {
  console.error([...new Set(problems)].join('\n'));
  process.exit(1);
}

/** the file that is replaced */
const before = () => {
  if (!existsSync(target)) return null;
  try {
    return readJson(target);
  } catch {
    console.error(`${target} is damaged: take it from git again (git checkout), so that the version goes on from there`);
    process.exit(1);
  }
};
const old = before();
const title = '숫자 바꾼 문제와 속산 풀이';
// one question a line: changes can be read
const rows = (x) => `{\n${Object.entries(x).map(([id, v]) => `${JSON.stringify(id)}:${JSON.stringify(v)}`).join(',\n')}\n}`;
const fileOf = (version) => Buffer.from(`${JSON.stringify({ format: 'jobhunter.twins.v1', id: TWINS_ID, version, title }).slice(0, -1)},"questions":${rows(questions)}${Object.keys(quick).length ? `,"quick":${rows(quick)}` : ''}}\n`);
// byte by byte: the index below tells the phone size and checksum of the file that lies in the folder
const same = old && fileOf(old.version).equals(readFileSync(target));
if (opt.check) {
  console.log(`${path.relative(ROOT, target)} is ${same ? 'up to date' : `NOT what its source gives: node scripts/pack/twins.mjs${sample ? ' --sample' : ''}`}`);
  process.exit(same ? 0 : 1);
}
// the phone takes only higher versions, also when the file itself was lost
const version = same ? old.version : Math.max(old?.version ?? 0, index.twins?.[0]?.version ?? 0) + 1;
const bytes = fileOf(version);
decodeTwins(new Uint8Array(bytes).buffer); // never write what the phone would refuse
if (!same) writeFileSync(target, bytes);

for (const [what, now, then] of [['questions', questions, old?.questions], ['quick solutions', quick, old?.quick]]) {
  const gone = Object.keys(then ?? {}).filter((id) => !now[id]);
  if (gone.length) console.warn(`  WARNING: ${gone.length} ${what} of version ${old.version} are gone: ${gone.slice(0, 10).join(', ')}`);
}
if (twice.length) console.warn(`  the same answer twice in a row (too few different ones): ${twice.join(', ')}`);
const n = made.reduce((s, [, v]) => s + v.length, 0);
console.log(`twins v${version}: ${made.length} questions, ${n} versions, ${Object.keys(quick).length} quick solutions, ${(bytes.length / 1e6).toFixed(2)} MB${same ? ' (unchanged)' : ''}`);
if (!sample) {
  index.twins = [{ id: TWINS_ID, version, title, file: 'packs/twins.json', bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), questions: made.length }];
  writeFileSync(path.join(DATA, 'index.json'), JSON.stringify(index, null, 2) + '\n');
}
