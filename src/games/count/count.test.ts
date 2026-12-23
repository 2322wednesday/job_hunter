import { describe, expect, it } from 'vitest';
import { seeded, type Rand } from '../kit';
import { cloud, mixed, shares, sizesFor } from './cloud';
import { CLEAR, countsFor, leaning, MAX, MIN, more, practiceCounts, ratio, realCounts, sides, Stairs, type Counts } from './items';
import { josa, PAIRS, wordPairs } from './words';

const longest = (xs: unknown[]) => xs.reduce<[number, number]>(([best, run], x, i) => [Math.max(best, x === xs[i - 1] ? run + 1 : 1), x === xs[i - 1] ? run + 1 : 1], [0, 0])[0];
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe('the questions of 실전', () => {
  it('46 of them, two obvious, four ties, both sides equally often', () => {
    for (let seed = 0; seed < 400; seed++) {
      const all = realCounts(seeded(seed));
      expect(all).toHaveLength(46);
      const ties = all.flatMap((c, i) => (c[0] === c[1] ? [i] : []));
      expect(ties).toHaveLength(4);
      expect(ties[0]).toBeGreaterThan(3);
      ties.forEach((i, k) => k && expect(i - ties[k - 1]).toBeGreaterThan(1));
      for (const c of all) for (const n of c) expect(n >= MIN && n <= MAX && Number.isInteger(n)).toBe(true);
      expect(Math.min(ratio(all[0]), ratio(all[1]))).toBeGreaterThan(1.85);
      const asked = all.filter((c) => c[0] !== c[1]);
      expect(asked.filter(([a, b]) => a > b)).toHaveLength(21);
      expect(longest(asked.map((c) => more(c)))).toBeLessThanOrEqual(3);
      for (const c of asked.slice(2)) expect(ratio(c) > 1.07 && ratio(c) < 1.26).toBe(true);
    }
  });

  it('get harder, and ties do not stand out by their size', () => {
    const plays = Array.from({ length: 300 }, (_, s) => realCounts(seeded(s)));
    const at = (from: number, to: number) => mean(plays.flatMap((p) => p.slice(from, to).filter((c) => c[0] !== c[1]).map(ratio)));
    expect(at(2, 12)).toBeCloseTo(1.19, 1);
    expect(at(36, 46)).toBeCloseTo(1.11, 1);
    expect(at(2, 12) - at(36, 46)).toBeGreaterThan(0.05);
    const sum = (tie: boolean) => mean(plays.flatMap((p) => p.slice(2).filter((c) => (c[0] === c[1]) === tie).map((c) => c[0] + c[1])));
    expect(Math.abs(sum(true) - sum(false))).toBeLessThan(3);
  });
});

describe('연습', () => {
  it('every level and length: no ties, inside the limits, getting closer', () => {
    for (const level of ['easy', 'real'] as const)
      for (const n of [10, 20, 46])
        for (let seed = 0; seed < 60; seed++) {
          const all = practiceCounts(level, n, seeded(seed));
          expect(all).toHaveLength(n);
          const left = all.filter((c) => c[0] > c[1]).length;
          expect(left).toBe(n / 2);
          expect(all.every((c) => c[0] !== c[1] && Math.min(...c) >= MIN && Math.max(...c) <= MAX)).toBe(true);
          expect(ratio(all[0])).toBeGreaterThan(ratio(all[n - 1]));
          if (level === 'easy') expect(Math.min(...all.map(ratio))).toBeGreaterThan(1.25);
        }
  });

  it('counts come close to any ratio', () => {
    for (let seed = 0; seed < 200; seed++) for (const r of [1.03, 1.05, 1.1, 1.15, 1.3, 1.6, 2]) expect(Math.abs(ratio(countsFor(r, seeded(seed))) - r) / (r - 1)).toBeLessThan(0.2);
  });

  it('sides work for odd and tiny numbers', () => {
    for (const n of [1, 2, 3, 7]) expect(sides(n, seeded(n))).toHaveLength(n);
  });
});

describe('맞춤', () => {
  /** right with 50 % by guessing; at the ratio 1 + `limit` with 71 % */
  const chance = (excess: number, limit: number) => 1 - 0.5 * Math.exp(-0.5365 * (excess / limit) ** 1.6);
  const play = (limit: number, n: number, rand: Rand) => {
    const s = new Stairs();
    const seen: number[] = [];
    for (let i = 0; i < n; i++) {
      const c: Counts = s.next('left', rand);
      seen.push(ratio(c) - 1);
      s.answer(rand() < chance(ratio(c) - 1, limit));
    }
    return { limit: s.limit(), seen };
  };
  const plays = (limit: number, n: number) => Array.from({ length: 400 }, (_, i) => play(limit, n, seeded(i * 7 + n)));

  it('settles near the limit of the learner, whatever it is', () => {
    for (const limit of [0.06, 0.1, 0.16, 0.25, 0.4]) {
      const all = plays(limit, 46);
      const last = mean(all.flatMap((p) => p.seen.slice(23).map(Math.log)));
      expect(Math.exp(last) / limit, `level at ${limit}`).toBeGreaterThan(0.8);
      expect(Math.exp(last) / limit, `level at ${limit}`).toBeLessThan(1.3);
      const told = all.flatMap((p) => (p.limit ? [Math.log(p.limit / limit)] : []));
      expect(told.length).toBeGreaterThan(380);
      expect(Math.abs(mean(told)), `limit ${limit}`).toBeLessThan(0.25);
      // two of three plays within a factor of 1.5
      expect(told.filter((x) => Math.abs(x) < Math.log(1.5)).length / told.length, `spread at ${limit}`).toBeGreaterThan(0.66);
    }
  });

  it('better learners end lower, also after 20 questions', () => {
    const m = [0.06, 0.12, 0.25].map((l) => mean(plays(l, 20).flatMap((p) => p.seen.slice(12))));
    expect(m[0]).toBeLessThan(m[1] * 0.85);
    expect(m[1]).toBeLessThan(m[2] * 0.85);
  });

  it('stays in bounds for somebody who is always right or always wrong', () => {
    for (const ok of [true, false]) {
      const s = new Stairs();
      for (let i = 0; i < 60; i++) {
        const c = s.next('right', seeded(i));
        expect(c[1]).toBeGreaterThan(c[0]);
        expect(c[0] >= MIN && c[1] <= MAX).toBe(true);
        s.answer(ok);
      }
      expect(s.limit()).toBeUndefined();
    }
  });
});

describe('the picture', () => {
  const em = { w: 1.85, h: 0.9 };
  // the sizes of the picture on 360 × 560, 393 × 760 and 430 × 932, and one that is much too small
  const areas: [number, number][] = [[344, 320], [377, 440], [414, 482], [300, 260]];
  const half = (w: number, h: number) => ({ x: 6, y: 6, w: w / 2 - 12, h: h - 12 });

  it('all words are there, inside, without touching', () => {
    for (const [w, h] of areas)
      for (const n of [15, 16, 17, 30, 45])
        for (let seed = 0; seed < 40; seed++) {
          const box = half(w, h);
          const rand = seeded(seed * 100 + n);
          const sizes = sizesFor(w, h);
          const spots = cloud(seed % 2 ? shares(n, sizes) : mixed(n, sizes, rand), box, em, rand);
          expect(spots).toHaveLength(n);
          const rects = spots.map((s) => [s.x - (s.size * em.w) / 2, s.y - (s.size * em.h) / 2, s.x + (s.size * em.w) / 2, s.y + (s.size * em.h) / 2]);
          for (const [i, a] of rects.entries()) {
            expect(a[0] >= 5.99 && a[1] >= 5.99 && a[2] <= 6.01 + box.w && a[3] <= 6.01 + box.h).toBe(true);
            for (const b of rects.slice(i + 1)) expect(a[2] + 2.9 <= b[0] || b[2] + 2.9 <= a[0] || a[3] + 2.9 <= b[1] || b[3] + 2.9 <= a[1]).toBe(true);
          }
        }
  });

  it('letters are 11, 14 and 19 px and never under 10', () => {
    expect(sizesFor(374, 420)).toEqual([19, 14, 11]);
    for (const [w, h] of areas) expect(Math.min(...sizesFor(w, h))).toBeGreaterThanOrEqual(10);
  });

  it('실전: sizes by chance, so in some questions the side with fewer words is the darker one, but never as a rule', () => {
    const sizes = sizesFor(374, 420);
    let darker = 0;
    let all = 0;
    for (let seed = 0; seed < 60; seed++) {
      const rand = seeded(seed);
      for (const [a, b] of realCounts(rand)) {
        if (a === b) continue;
        const [x, y] = [a, b].map((n) => mixed(n, sizes, rand).reduce((s, z) => s + z ** 2, 0));
        all++;
        if (x > y !== a > b) darker++;
      }
    }
    expect(darker / all).toBeGreaterThan(0.06);
    expect(darker / all).toBeLessThan(0.18);
  });

  it('쉽게, many or few words: the same spread and the same ink per word', () => {
    const look = (n: number) => {
      const all = Array.from({ length: 300 }, (_, s) => cloud(shares(n, sizesFor(374, 420)), half(374, 420), em, seeded(s * 31 + n)));
      const sd = (f: (s: { x: number; y: number }) => number) => mean(all.map((c) => Math.sqrt(mean(c.map((s) => (f(s) - mean(c.map(f))) ** 2)))));
      return {
        x: mean(all.flatMap((c) => c.map((s) => s.x))),
        y: mean(all.flatMap((c) => c.map((s) => s.y))),
        dx: sd((s) => s.x),
        dy: sd((s) => s.y),
        ink: mean(all.flatMap((c) => c.map((s) => s.size ** 2))),
      };
    };
    const few = look(20);
    const many = look(40);
    for (const k of ['x', 'y', 'dx', 'dy'] as const) expect(Math.abs(few[k] / many[k] - 1), k).toBeLessThan(0.06);
    for (let n = 15; n <= 45; n++) expect(Math.abs(look1(n) / 226 - 1), `ink of ${n}`).toBeLessThan(0.02);
    expect(Math.abs(few.ink / many.ink - 1)).toBeLessThan(0.02);
  });
  const look1 = (n: number) => mean(cloud(shares(n, sizesFor(374, 420)), half(374, 420), em, seeded(n)).map((s) => s.size ** 2));
});

describe('the words', () => {
  it('at least 14 pairs, two letters each, no letter on both sides', () => {
    expect(PAIRS.length).toBeGreaterThanOrEqual(14);
    expect(new Set(PAIRS.flat()).size).toBe(PAIRS.length * 2);
    for (const [a, b] of PAIRS) {
      expect(a).toMatch(/^[가-힣]{2}$/);
      expect(b).toMatch(/^[가-힣]{2}$/);
      expect([...a].some((x) => b.includes(x))).toBe(false);
    }
  });

  it('every pair before one comes again, never twice in a row, good words on both sides', () => {
    const good = new Set(PAIRS.map((p) => p[0]));
    for (let seed = 0; seed < 200; seed++) {
      const all = wordPairs(46, seeded(seed));
      expect(all).toHaveLength(46);
      expect(new Set(all.slice(0, PAIRS.length).map((p) => [...p].sort().join())).size).toBe(PAIRS.length);
      all.forEach((p, i) => i && expect([...p].sort()).not.toEqual([...all[i - 1]].sort()));
      expect(all.filter((p) => good.has(p[0]))).toHaveLength(23);
    }
  });

  it('particles', () => expect([josa('새싹', '이', '가'), josa('여유', '이', '가')]).toEqual(['새싹이', '여유가']));
});

describe('the side that is taken when unsure', () => {
  it('needs eight answers and seventy percent', () => {
    const n = (l: number, r: number) => leaning([...Array<'left'>(l).fill('left'), ...Array<'right'>(r).fill('right')]);
    expect([n(7, 0), n(6, 2), n(5, 3), n(2, 6)]).toEqual([undefined, 'left', undefined, 'right']);
  });
  it('large differences start at 1.15', () => expect(CLEAR).toBe(1.15));
});
