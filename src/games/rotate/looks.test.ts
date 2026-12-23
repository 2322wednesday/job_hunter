import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { seeded } from '../kit';
import { blockFigures, cellsOf, distinct, isFigure, nameOf } from './blocks';
import { Figure, letterFigures } from './figure';
import { after, OPS, questions, same, shortest, slip, turn, type Look, type Op } from './looks';

const LOOKS: Look[] = [0, 1].flatMap((m) => Array.from({ length: 8 }, (_, k) => ({ m, k }) as Look));

// the same thing with matrices: screen coordinates, y points down
type M = [number, number, number, number];
const mul = ([a, b, c, d]: M, [e, f, g, h]: M): M => [a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h];
const clockwise = (deg: number): M => {
  const r = (deg * Math.PI) / 180;
  return [Math.cos(r), -Math.sin(r), Math.sin(r), Math.cos(r)];
};
const MATRIX: Record<Op, M> = { L: clockwise(-45), R: clockwise(45), H: [-1, 0, 0, 1], V: [1, 0, 0, -1] };
const matrixOf = ({ m, k }: Look): M => mul(clockwise(k * 45), m ? [-1, 0, 0, 1] : [1, 0, 0, 1]);
const near = (a: M, b: M) => a.every((x, i) => Math.abs(x - b[i]) < 1e-9);

/** length of the shortest way, by trying every sequence with matrices */
function tryAll(from: Look, to: Look): { length: number; ways: string[] } {
  let all: { way: string; at: M }[] = [{ way: '', at: matrixOf(from) }];
  for (let length = 0; ; length++) {
    const hits = all.filter((x) => near(x.at, matrixOf(to)));
    if (hits.length) return { length, ways: hits.map((x) => x.way).sort() };
    all = all.flatMap((x) => OPS.map((op) => ({ way: x.way + op, at: mul(MATRIX[op], x.at) })));
  }
}

describe('looks', () => {
  it('every step does what its matrix does', () => {
    for (const l of LOOKS) for (const op of OPS) expect(near(matrixOf(turn(l, op)), mul(MATRIX[op], matrixOf(l))), `${l.m} ${l.k} ${op}`).toBe(true);
  });

  it('is drawn the way it is computed', () => {
    for (const look of LOOKS)
      for (const fig of ['R', 1149]) {
        // SVG applies the last transform first
        const [, deg, flip] = /<g transform="rotate\((\d+)\)( scale\(-1 1\))?">/.exec(renderToStaticMarkup(createElement(Figure, { fig, look })))!;
        expect(near(mul(clockwise(Number(deg)), flip ? [-1, 0, 0, 1] : [1, 0, 0, 1]), matrixOf(look))).toBe(true);
      }
  });

  it('16 looks, all different', () => {
    LOOKS.forEach((a, i) => LOOKS.forEach((b, j) => expect(near(matrixOf(a), matrixOf(b))).toBe(i === j)));
  });

  it('tells a mirrored result from one that only lies at another angle', () => {
    for (const a of LOOKS)
      for (const b of LOOKS) {
        const turned = Array.from({ length: 8 }, (_, n) => near(mul(clockwise(n * 45), matrixOf(a)), matrixOf(b)));
        expect(slip(a, b)).toBe(turned[0] ? undefined : turned.includes(true) ? 'angle' : 'mirror');
      }
  });

  it('finds all shortest ways, never more than three steps', () => {
    for (const a of LOOKS)
      for (const b of LOOKS) {
        const ways = shortest(a, b);
        const { length, ways: all } = tryAll(a, b);
        expect(length).toBeLessThanOrEqual(3);
        expect(ways.map((w) => w.join('')).sort()).toEqual(all);
        for (const w of ways) expect(same(after(a, w), b)).toBe(true);
      }
  });
});

describe('questions', () => {
  it('two or three steps, about 55 % three, about 60 % mirrored, none twice', () => {
    let three = 0;
    let mirrored = 0;
    for (let seed = 0; seed < 300; seed++) {
      const rand = seeded(seed);
      const next = questions<string | number>(seed % 2 ? letterFigures(rand) : blockFigures(rand), rand);
      const seen = new Set<string>();
      for (let i = 0; i < 40; i++) {
        const q = next();
        const { length } = tryAll(q.start, q.target);
        expect(length).toBe(q.min);
        expect([2, 3]).toContain(length);
        expect(q.start.m !== q.target.m).toBe(q.mirror);
        const name = JSON.stringify([q.figure, q.start, q.target]);
        expect(seen.has(name)).toBe(false);
        seen.add(name);
        three += length === 3 ? 1 : 0;
        mirrored += q.mirror ? 1 : 0;
      }
    }
    expect(three / 12_000).toBeCloseTo(0.55, 2);
    expect(mirrored / 12_000).toBeCloseTo(0.6, 2);
  });

  it('starts gently when asked to, and lies in every way', () => {
    const starts = new Set<string>();
    for (let seed = 0; seed < 300; seed++) {
      const q = questions(letterFigures(seeded(seed)), seeded(seed), true)();
      expect(q.min).toBe(2);
      starts.add(`${q.start.m}${q.start.k}`);
    }
    expect(starts.size).toBe(16);
  });

  it('letters: all seven before one comes again, never twice in a row', () => {
    for (let seed = 0; seed < 200; seed++) {
      const next = letterFigures(seeded(seed));
      const all = Array.from({ length: 28 }, next);
      for (let i = 0; i < 28; i += 7) expect([...all.slice(i, i + 7)].sort().join('')).toBe('FGJLPQR');
      expect(all.some((x, i) => i > 0 && x === all[i - 1])).toBe(false);
    }
  });
});

describe('block figures', () => {
  // laid as text, turned and mirrored as text
  const rows = (mask: number) => Array.from({ length: 4 }, (_, r) => Array.from({ length: 4 }, (_, c) => (mask & (1 << (r * 4 + c)) ? '#' : '.')).join(''));
  const cut = (g: string[]) => {
    const h = g.filter((r) => r.includes('#'));
    const cols = [0, 1, 2, 3].filter((c) => h.some((r) => r[c] === '#'));
    return h.map((r) => cols.map((c) => r[c]).join('')).join('/');
  };
  const quarter = (g: string[]) => g.map((_, r) => g.map((row) => row[r]).reverse().join(''));
  const flip = (g: string[]) => g.map((r) => [...r].reverse().join(''));
  const ways = (mask: number) => {
    const turned = [rows(mask)];
    for (let i = 0; i < 3; i++) turned.push(quarter(turned[i]));
    return [...turned, ...turned.map(flip)].map(cut);
  };

  it('6-8 joined cells without any symmetry, no figure twice in a play', () => {
    for (let seed = 0; seed < 150; seed++) {
      const next = blockFigures(seeded(seed));
      const names = new Set<string>();
      for (let i = 0; i < 12; i++) {
        const mask = next();
        const cells = cellsOf(mask);
        expect(cells.length).toBeGreaterThanOrEqual(6);
        expect(cells.length).toBeLessThanOrEqual(8);
        // joined: colour the first cell and let it spread
        const wet = new Set([cells[0].join()]);
        for (let k = 0; k < 16; k++) for (const [r, c] of cells) if ([[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]].some((x) => wet.has(x.join()))) wet.add(`${r},${c}`);
        expect(wet.size).toBe(cells.length);
        const all = ways(mask);
        expect(new Set(all).size).toBe(8);
        const name = [...all].sort()[0];
        expect(names.has(name)).toBe(false);
        names.add(name);
      }
    }
  });

  it('knows how alike the copies are, and does not run dry', () => {
    expect(distinct(0b0000_0010_0010_0111)).toBe(0); // a T is its own mirror picture
    expect(isFigure(0b0000_0010_0010_0111)).toBe(false);
    const next = blockFigures(seeded(1));
    const all = Array.from({ length: 200 }, next);
    expect(all.every(isFigure)).toBe(true);
    expect(new Set(all.map(nameOf)).size).toBeGreaterThan(90);
  });
});
