import { describe, expect, it } from 'vitest';
import { seeded } from '../kit';
import { CELLS, closest, countFences, noFences, PORTS, solutions, solve, solved, trace, turnPort, type Fence, type Fences, type Pair } from './field';
import { BANK, kindFor, puzzles, read, type Kind, type Level } from './puzzles';

const at = (...list: [row: number, col: number, f: Fence][]): Fences => {
  const f = noFences();
  for (const [r, c, x] of list) f[r * 5 + c] = x;
  return f;
};

// written apart from field.ts: rows and columns, steps as differences, the port from where the way ends
function drive(f: ArrayLike<number>, port: number): number {
  const side = 'TRBL'[Math.floor(port / 5)];
  const i = port % 5;
  let [r, c] = { T: [0, i], R: [i, 4], B: [4, i], L: [i, 0] }[side]!;
  let [dr, dc] = { T: [1, 0], R: [0, -1], B: [-1, 0], L: [0, 1] }[side]!;
  for (let n = 0; r >= 0 && r < 5 && c >= 0 && c < 5; n++) {
    if (n > 60) throw new Error('goes in circles');
    const x = f[r * 5 + c];
    if (x === 1) [dr, dc] = [-dc, -dr];
    if (x === 2) [dr, dc] = [dc, dr];
    r += dr;
    c += dc;
  }
  return r < 0 ? c : r > 4 ? 10 + c : c > 4 ? 5 + r : 15 + r;
}

/** number of answers with exactly n fences, by trying every placement */
function tryAll(pairs: Pair[], n: number): number {
  const f = new Uint8Array(CELLS);
  const place = (from: number, left: number): number => {
    if (!left) return pairs.every(([a, b]) => drive(f, a) === b) ? 1 : 0;
    let hits = 0;
    for (let cell = from; cell <= CELLS - left; cell++) {
      for (const x of [1, 2]) {
        f[cell] = x;
        hits += place(cell + 1, left - 1);
      }
      f[cell] = 0;
    }
    return hits;
  };
  return place(0, n);
}

describe('trace', () => {
  it('drives straight through an empty field', () => {
    for (let i = 0; i < 5; i++) {
      expect(trace(noFences(), i).exit).toBe(10 + i);
      expect(trace(noFences(), 15 + i).exit).toBe(5 + i);
    }
  });

  it('turns at both sides of both fences', () => {
    const slash = at([2, 2, 1]);
    const back = at([2, 2, 2]);
    // from the left, right, top, bottom into the middle
    expect([17, 7, 2, 12].map((p) => trace(slash, p).exit)).toEqual([2, 12, 17, 7]); // up, down, left, right
    expect([17, 7, 2, 12].map((p) => trace(back, p).exit)).toEqual([12, 2, 7, 17]); // down, up, right, left
    expect(trace(slash, 17).cells).toEqual([10, 11, 12, 7, 2]);
  });

  it('agrees with a second way to compute it, and every way can be driven backwards', () => {
    const rand = seeded(7);
    for (let k = 0; k < 3000; k++) {
      const f = Array.from({ length: CELLS }, () => (rand() < 0.6 ? 0 : rand() < 0.5 ? 1 : 2) as Fence);
      for (let p = 0; p < PORTS; p++) {
        const { exit } = trace(f, p);
        expect(exit).toBe(drive(f, p));
        expect(trace(f, exit).exit).toBe(p);
      }
    }
  });
});

describe('solver', () => {
  it('finds minimum and number of answers like trying everything (up to 3 fences, whole bank)', () => {
    for (const kind of ['2:2', '3:2', '2:3', '3:3'] as Kind[])
      for (const text of BANK[kind]) {
        const pairs = read(text);
        const s = solve(pairs, 6)!;
        expect(`${pairs.length}:${s.min}`).toBe(kind);
        for (let n = 0; n < s.min; n++) expect(tryAll(pairs, n)).toBe(0);
        expect(tryAll(pairs, s.min)).toBe(s.answers.length);
      }
  }, 60_000);

  it('answers are right, different, and none has a useless fence', () => {
    for (const kind of Object.keys(BANK) as Kind[])
      for (const text of BANK[kind].slice(0, 40)) {
        const pairs = read(text);
        const answers = solutions(pairs, Number(kind[2]));
        expect(new Set(answers.map((a) => a.join(''))).size).toBe(answers.length);
        for (const a of answers) {
          expect(pairs.every(([from, to]) => drive(a, from) === to)).toBe(true);
          expect(countFences(a)).toBe(Number(kind[2]));
        }
      }
  }, 60_000);

  it('gives the answer that is most like mine', () => {
    const answers = [at([0, 0, 1], [1, 1, 1]), at([0, 0, 1], [2, 2, 2])];
    expect(closest(answers, at([2, 2, 2]))).toBe(answers[1]);
    expect(closest(answers, noFences())).toBe(answers[0]);
  });
});

describe('bank', () => {
  it('at least 600 puzzles, all solvable with the promised number, nobody arrives by itself', () => {
    const all = Object.entries(BANK);
    expect(all.flatMap(([, v]) => v).length).toBeGreaterThanOrEqual(600);
    for (const [kind, list] of all) {
      expect(new Set(list).size).toBe(list.length);
      for (const text of list) {
        const pairs = read(text);
        expect(text).toMatch(/^([a-t]{4}|[a-t]{6})$/);
        expect(new Set(pairs.flat()).size).toBe(2 * Number(kind[0]));
        expect(pairs.some(([a, b]) => drive(noFences(), a) === b)).toBe(false);
        expect(solve(pairs, 6)?.min).toBe(Number(kind[2]));
      }
    }
  }, 60_000);

  it('the same puzzle is not in it a second time, turned or mirrored', () => {
    const name = (pairs: Pair[]) => pairs.map((p) => [...p].sort((a, b) => a - b).join('-')).sort().join(' ');
    const seen = new Set<string>();
    for (const list of Object.values(BANK))
      for (const text of list) {
        expect(seen.has(name(read(text)))).toBe(false);
        for (let way = 0; way < 8; way++) seen.add(name(read(text).map((p) => p.map((x) => turnPort(x, way)) as Pair)));
      }
  });
});

describe('turnPort', () => {
  it('turns and mirrors the whole field, not only the ports', () => {
    // where a cell goes; fences lie on the other diagonal after a quarter turn and after a mirror
    const cell = (i: number, way: number) => {
      let [r, c] = [Math.floor(i / 5), i % 5];
      if (way & 4) c = 4 - c;
      for (let k = way & 3; k > 0; k--) [r, c] = [c, 4 - r];
      return r * 5 + c;
    };
    const rand = seeded(3);
    for (let n = 0; n < 200; n++) {
      const f = Array.from({ length: CELLS }, () => (rand() < 0.7 ? 0 : rand() < 0.5 ? 1 : 2) as Fence);
      for (let way = 0; way < 8; way++) {
        const odd = ((way & 3) + (way >> 2)) % 2;
        const g = noFences();
        f.forEach((x, i) => (g[cell(i, way)] = (x && odd ? 3 - x : x) as Fence));
        for (let p = 0; p < PORTS; p++) expect(trace(g, turnPort(p, way)).exit).toBe(turnPort(trace(f, p).exit, way));
      }
    }
  });
});

describe('puzzles of a play', () => {
  const LEVELS: Level[] = ['easy', 'normal', 'hard'];

  it('48 in a row: right minimum, right answers, no repetition', () => {
    for (const level of LEVELS)
      for (let seed = 0; seed < 60; seed++) {
        const next = puzzles(level, seeded(seed));
        const seen = new Set<string>();
        for (let i = 0; i < 48; i++) {
          const p = next();
          expect(new Set(p.pairs.flat()).size).toBe(2 * Number(p.kind[0]));
          expect(p.answers.length).toBeGreaterThan(0);
          for (const a of [p.answers[0], p.answers.at(-1)!]) {
            expect(solved(a, p.pairs)).toBe(true);
            expect(p.pairs.every(([from, to]) => drive(a, from) === to)).toBe(true);
            expect(countFences(a)).toBe(p.min);
          }
          const name = JSON.stringify(p.pairs);
          expect(seen.has(name)).toBe(false);
          seen.add(name);
        }
      }
  }, 60_000);

  it('gets harder with the number', () => {
    const rand = seeded(1);
    const kinds = (level: Level, nth: number) => new Set(Array.from({ length: 400 }, () => kindFor(level, nth, rand)));
    expect([...kinds('easy', 1)]).toEqual(['2:2']);
    for (const k of kinds('easy', 10)) expect(k[0]).toBe('2');
    for (const nth of [1, 6, 12]) for (const k of kinds('normal', nth)) expect(Number(k[2])).toBeLessThanOrEqual(4);
    const late = Array.from({ length: 2000 }, () => kindFor('normal', 15, rand));
    expect(late.filter((k) => k[0] === '3' && Number(k[2]) >= 4).length / 2000).toBeGreaterThan(0.8);
    for (const k of kinds('hard', 1)) expect(Number(k[2])).toBeGreaterThanOrEqual(4);
  });
});
