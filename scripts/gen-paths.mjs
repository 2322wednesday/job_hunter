#!/usr/bin/env node
// Makes the puzzles of the game 길 만들기: src/games/path/bank.json (docs/GAMES.md, path). Needs Node 24.
//   node scripts/gen-paths.mjs [--seed 1]    draw random puzzles, solve them, write the bank (seconds)
//   node scripts/gen-paths.mjs --check       try every placement of fences for every puzzle of the bank, with other code
//                                            than the solver, and compare minimum and number of answers (a minute or two)
//
// The bank: "travellers:fences" → puzzles, separated by spaces. A puzzle is a row of letters, two per traveller: port
// where it comes in, port where it leaves (a = port 0 … t = port 19, see field.ts). Puzzles that are the same after
// turning, mirroring, renaming the travellers or driving backwards are in it only once.
import { readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { PORTS, solutions, solve, turnPort } from '../src/games/path/field.ts';

const FILE = path.resolve(import.meta.dirname, '../src/games/path/bank.json');
const QUOTA = { '2:2': 90, '2:3': 130, '2:4': 90, '3:2': 90, '3:3': 150, '3:4': 230, '3:5': 240, '3:6': 200 };

const write = (pairs) => pairs.flat().map((p) => String.fromCharCode(97 + p)).join('');
const read = (text) => [...text].reduce((all, c, i) => (i % 2 ? all.at(-1).push(c.charCodeAt(0) - 97) : all.push([c.charCodeAt(0) - 97]), all), []);

// ---------------------------------------------------------------- drawing
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** the same text for every puzzle that is only turned, mirrored, renamed or driven backwards */
const canonical = (pairs) =>
  Array.from({ length: 8 }, (_, way) =>
    write(
      pairs
        .map((p) => p.map((x) => turnPort(x, way)).sort((a, b) => a - b))
        .sort((a, b) => a[0] - b[0]),
    ),
  ).sort()[0];

function generate(seed) {
  const rand = seeded(seed);
  const bank = Object.fromEntries(Object.keys(QUOTA).map((k) => [k, []]));
  const seen = new Set();
  const open = () => Object.keys(QUOTA).some((k) => bank[k].length < QUOTA[k]);
  let tries = 0;
  for (; open(); tries++) {
    if (tries > 2_000_000) throw new Error('the bank does not fill up');
    const ports = Array.from({ length: PORTS }, (_, i) => i);
    for (let i = PORTS - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [ports[i], ports[j]] = [ports[j], ports[i]];
    }
    const pairs = Array.from({ length: rand() < 0.4 ? 2 : 3 }, (_, i) => [ports[2 * i], ports[2 * i + 1]]);
    if (pairs.some((p) => solutions([p], 0).length)) continue; // somebody arrives without any fence
    const s = solve(pairs, 6);
    const list = s && bank[`${pairs.length}:${s.min}`];
    if (!list || list.length >= QUOTA[`${pairs.length}:${s.min}`]) continue;
    const name = canonical(pairs);
    if (seen.has(name)) continue;
    seen.add(name);
    list.push(write(pairs));
  }
  writeFileSync(FILE, `{\n${Object.entries(bank).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v.join(' '))}`).join(',\n')}\n}\n`);
  console.log(`${Object.values(bank).flat().length} puzzles from ${tries} tries →`, FILE);
}

// ---------------------------------------------------------------- checking: nothing from field.ts but the counting of ports
/** where a traveller leaves; rows and columns, steps as differences */
function drive(board, port) {
  const i = port % 5;
  let [r, c, dr, dc] = port < 5 ? [0, i, 1, 0] : port < 10 ? [i, 4, 0, -1] : port < 15 ? [4, i, -1, 0] : [i, 0, 0, 1];
  while (r >= 0 && r < 5 && c >= 0 && c < 5) {
    const f = board[r * 5 + c];
    if (f === 1) [dr, dc] = [-dc, -dr];
    else if (f === 2) [dr, dc] = [dc, dr];
    r += dr;
    c += dc;
  }
  return r < 0 ? c : c > 4 ? 5 + r : r > 4 ? 10 + c : 15 + r;
}

/** how many boards with exactly n fences bring everybody home */
function countBoards(pairs, n) {
  const board = new Uint8Array(25);
  let hits = 0;
  const place = (from, left) => {
    if (!left) {
      if (pairs.every(([a, b]) => drive(board, a) === b)) hits++;
      return;
    }
    for (let cell = from; cell <= 25 - left; cell++) {
      for (const f of [1, 2]) {
        board[cell] = f;
        place(cell + 1, left - 1);
      }
      board[cell] = 0;
    }
  };
  place(0, n);
  return hits;
}

async function check() {
  const jobs = Object.entries(JSON.parse(readFileSync(FILE, 'utf8'))).flatMap(([k, v]) => v.split(' ').map((text) => ({ text, min: Number(k[2]), travellers: Number(k[0]) })));
  jobs.sort((a, b) => b.min - a.min);
  const total = jobs.length;
  const bad = [];
  let done = 0;
  await Promise.all(
    Array.from({ length: Math.max(1, availableParallelism() >> 1) }, () =>
      new Promise((ok, fail) => {
        const w = new Worker(import.meta.filename, { workerData: 'check' });
        const next = () => {
          const job = jobs.shift();
          if (job) w.postMessage(job);
          else void w.terminate().then(ok);
        };
        w.on('error', fail);
        w.on('message', (problem) => {
          done++;
          if (problem) bad.push(problem);
          next();
        });
        next();
      }),
    ),
  );
  console.log(`${done}/${total} puzzles checked by trying everything, ${bad.length} wrong`);
  for (const b of bad) console.log(' ', b);
  process.exitCode = bad.length ? 1 : 0;
}

if (!isMainThread && workerData === 'check') {
  parentPort.on('message', ({ text, min, travellers }) => {
    const pairs = read(text);
    const counts = Array.from({ length: min + 1 }, (_, n) => countBoards(pairs, n));
    const known = solutions(pairs, min).length;
    const fine = pairs.length === travellers && new Set(pairs.flat()).size === 2 * travellers && counts.slice(0, -1).every((n) => n === 0) && counts[min] === known && known > 0;
    parentPort.postMessage(fine ? null : `${text}: ${counts.join(' ')} (solver: ${known} with ${min})`);
  });
} else if (process.argv[1] === import.meta.filename) {
  const { values: o } = parseArgs({ options: { seed: { type: 'string', default: '1' }, check: { type: 'boolean' } } });
  if (o.check) await check();
  else generate(Number(o.seed));
}
