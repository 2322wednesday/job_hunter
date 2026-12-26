#!/usr/bin/env node
// Extracted questions as plain text, for proof-reading and for solving them blind.
//   node scripts/pack/text.mjs <raw.json> [--no 01,02,…]            questions only: no answers, no solutions
//   node scripts/pack/text.mjs <raw.json> [--no …] --answers        with answers, solutions and flags
import { parseArgs } from 'node:util';
import { blockLines as lines, readJson } from './raw.mjs';

const { values: opt, positionals } = parseArgs({ allowPositionals: true, options: { no: { type: 'string' }, answers: { type: 'boolean' } } });
if (!positionals[0]) {
  console.error('usage: node scripts/pack/text.mjs <raw.json> [--no 01,02] [--answers]');
  process.exit(2);
}
const raw = readJson(positionals[0]);
const want = opt.no?.split(',').map((s) => s.trim());
let group;
for (const q of raw.questions) {
  if (want && !want.includes(q.no)) continue;
  if (q.group && q.group !== group) console.log(`\n===== shared by [${q.group}]\n${lines(raw.groups[q.group].blocks).join('\n')}`);
  group = q.group;
  console.log(`\n=== ${raw.unit} ${q.no} (${q.type}${q.sub ? ` / ${q.sub}` : ''}${q.level ? `, level ${q.level}` : ''})${q.group ? ` [${q.group}]` : ''}\n${q.stem}${q.fix ? `\n  --- shown under the stem: ${q.fix}` : ''}`);
  if (q.body) console.log(lines(q.body).join('\n'));
  q.choices.forEach((c, i) => console.log(`  ${'①②③④⑤⑥⑦⑧'[i]} ${c.t ?? `[picture ${c.img}: ${c.alt}]`}`));
  if (!opt.answers) continue;
  console.log(`  --- answer ${q.answer}\n${lines(q.sol, '  > ').join('\n')}`);
  if (q.tip) console.log(`  --- tip\n${lines(q.tip, '  > ').join('\n')}`);
  if (q.note) console.log(`  --- note for the learner: ${q.note}`);
  if (q.flag) console.log(`  --- FLAG ${q.flag}`);
}
