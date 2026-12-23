import { describe, expect, it } from 'vitest';
import { seeded } from '../kit';
import { answerFor, makeBlock, type Answer } from './sequence';

const count = (xs: (Answer | undefined)[], a: Answer) => xs.filter((x) => x === a).length;
const longest = (xs: (Answer | undefined)[], a: Answer) => {
  let best = 0;
  let run = 0;
  for (const x of xs) best = Math.max(best, (run = x === a ? run + 1 : 0));
  return best;
};

describe('makeBlock', () => {
  it('two back: 12 of 23 are the same, no shape twice in a row, short runs', () => {
    for (let seed = 0; seed < 200; seed++) {
      const b = makeBlock(2, 23, seeded(seed));
      expect(b.shapes).toHaveLength(25);
      expect(b.answers.slice(0, 2)).toEqual([undefined, undefined]);
      expect([count(b.answers, 'two'), count(b.answers, 'none')]).toEqual([12, 11]);
      expect(b.shapes.some((s, i) => i > 0 && s === b.shapes[i - 1])).toBe(false);
      expect(longest(b.answers, 'two')).toBeLessThanOrEqual(2);
      expect(longest(b.answers, 'none')).toBeLessThanOrEqual(3);
    }
  });

  it('two and three back: a third each, one trap, never two right answers', () => {
    for (let seed = 0; seed < 200; seed++) {
      const b = makeBlock(3, 24, seeded(seed));
      expect(b.shapes).toHaveLength(27);
      expect(new Set(b.shapes.slice(0, 3)).size).toBe(3);
      expect((['two', 'three', 'none'] as const).map((a) => count(b.answers, a))).toEqual([8, 8, 8]);
      const traps = b.shapes.flatMap((s, i) => (i > 0 && s === b.shapes[i - 1] ? [b.answers[i]] : []));
      expect(traps).toEqual(['none']);
      b.shapes.forEach((_, i) => i >= 3 && expect(answerFor(b.shapes, i, 3)).toBe(b.answers[i]));
    }
  });

  it('two and three back: neither the place of the trap nor the last answers can be guessed', () => {
    const N = 600;
    const early = [0, 0, 0, 0];
    const last: Record<Answer, number> = { two: 0, three: 0, none: 0 };
    for (let seed = 0; seed < N; seed++) {
      const b = makeBlock(3, 24, seeded(seed));
      const trap = b.shapes.findIndex((s, i) => i > 0 && s === b.shapes[i - 1]) - 3;
      early[Math.floor(trap / 6)]++;
      for (const a of b.answers.slice(-6)) last[a!]++;
    }
    for (const k of early) expect(k / N).toBeGreaterThan(0.17);
    for (const k of Object.values(last)) expect(k / N / 6).toBeLessThan(0.4);
  });

  it('works for every length of 연습', () => {
    for (const back of [2, 3] as const) for (const n of [5, 10, 15, 20, 40]) expect(makeBlock(back, n, seeded(n)).shapes).toHaveLength(n + back);
  });
});
