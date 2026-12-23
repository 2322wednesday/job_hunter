import { describe, expect, it } from 'vitest';
import { seeded } from '../kit';
import { family, KINDS, makeAsk, quarter, type Ask, type Kind } from './questions';

const SEEDS = 500;
/** a chain of questions, as in a round: each knows the answer before */
function each(kind: Kind, hard: boolean, check: (a: Ask, last?: number) => void) {
  const rand = seeded(hard ? 77 : 7);
  let last: number | undefined;
  for (let i = 0; i < SEEDS; i++) {
    const a = makeAsk(kind, hard, last, rand);
    check(a, last);
    last = a.answer;
  }
}
/** in how many of the lists: counted here from the lists only */
const friends = (a: Ask, x: number) => a.lists.reduce((n, l) => n + (l.indexOf(x) >= 0 ? 1 : 0), 0);
const options = (a: Ask, n: number) => a.options.filter((x) => friends(a, x) === n).length;

describe.each([false, true])('harder half: %s', (hard) => {
  it('every kind: exactly one option is right, nothing twice in a list or among the options, no answer twice in a row', () => {
    for (const kind of KINDS)
      each(kind, hard, (a, last) => {
        const wanted = kind === 'bus' ? 0 : 3;
        expect(a.options.filter((x) => friends(a, x) === wanted)).toEqual([a.answer]);
        expect(new Set(a.options).size).toBe(a.options.length);
        expect(a.lists).toHaveLength(3);
        for (const l of a.lists) {
          expect(new Set(l).size).toBe(l.length);
          if (kind !== 'bus') expect(l).toHaveLength(hard ? 4 : 3);
          if (kind !== 'bus') for (const x of l) expect(a.options).toContain(x);
        }
        if (kind !== 'bus') expect(a.answer).not.toBe(last);
      });
  });

  it('day and menu: the common thing moves from list to list', () => {
    for (const kind of ['day', 'menu'] as const)
      each(kind, hard, (a) => {
        const at = a.lists.map((l) => l.indexOf(a.answer));
        expect(at[0]).not.toBe(at[1]);
        expect(at[1]).not.toBe(at[2]);
      });
  });

  it('day: calendar order, some days of two friends', () => {
    each('day', hard, (a) => {
      expect(a.options).toEqual([0, 1, 2, 3, 4, 5, 6]);
      expect(options(a, 2)).toBeGreaterThanOrEqual(1);
    });
  });

  it('place: at most one building per quarter, one or more of two friends', () => {
    each('place', hard, (a) => {
      expect(a.options).toHaveLength(16);
      for (const l of a.lists) expect(new Set(l.map(quarter)).size).toBe(l.length);
      expect(options(a, 2)).toBeGreaterThanOrEqual(1);
    });
  });

  it('menu: the options are the dishes that appeared', () => {
    let near = 0;
    let all = 0;
    each('menu', hard, (a) => {
      expect([3, 2, 1, 0].map((n) => options(a, n))).toEqual(hard ? [1, 2, 5, 0] : [1, 1, 4, 0]);
      expect(a.options.every((d) => d >= 0 && d < (hard ? 25 : 20))).toBe(true);
      // harder half: two colours, four each, so that the colour of the answer is no hint
      if (hard) for (const d of a.options) expect(a.options.filter((o) => family(o) === family(d))).toHaveLength(4);
      near += a.options.filter((d) => d !== a.answer && family(d) === family(a.answer)).length;
      all += a.options.length - 1;
    });
    if (!hard) expect(near / all).toBeLessThan(0.3);
  });

  it('bus: a double digit (33, 399) is no sign of the fake', () => {
    const double = (x: number) => new Set(String(x)).size < String(x).length;
    const n = { fake: 0, fakes: 0, real: 0, reals: 0 };
    const rand = seeded(5);
    for (let i = 0; i < 20_000; i++) {
      const a = makeAsk('bus', hard, undefined, rand);
      for (const x of a.options) {
        n[x === a.answer ? 'fakes' : 'reals']++;
        if (double(x)) n[x === a.answer ? 'fake' : 'real']++;
      }
    }
    expect(Math.abs(n.fake / n.fakes - n.real / n.reals)).toBeLessThan(0.03);
  });

  it('bus: 2+1+2 or 2+2+2, one 1-digit, three 2-digit; the fake has the length of the missing one and seen digits', () => {
    each('bus', hard, (a) => {
      expect(a.lists.map((l) => l.length)).toEqual(hard ? [2, 2, 2] : [2, 1, 2]);
      const shown = a.lists.flat();
      expect(new Set(shown).size).toBe(shown.length);
      const long = (xs: number[]) => [1, 2, 3].map((n) => xs.filter((x) => String(x).length === n).length);
      expect(long(shown)).toEqual(hard ? [1, 3, 2] : [1, 3, 1]);
      expect(long(a.options)).toEqual(long(shown));
      expect(shown.filter((x) => !a.options.includes(x))).toHaveLength(1);
      expect([...String(a.answer)].every((d) => shown.join('').includes(d))).toBe(true);
    });
  });
});

it('every answer comes up', () => {
  for (const [kind, n] of [['day', 7], ['place', 16], ['menu', 25]] as const) {
    const seen = new Set<number>();
    each(kind, true, (a) => void seen.add(a.answer));
    expect(seen.size).toBe(n);
  }
});
