import { describe, expect, it } from 'vitest';
import { seeded } from '../kit';
import { judge, makeTask, mixes, tapsOf, type Level, type Mix, type Task } from './task';

const LEVELS: Level[] = ['twice', 'mixed', 'real'];
const take = (level: Level, n: number, seed: number): Mix[] => {
  const gen = mixes(level, seeded(seed));
  return Array.from({ length: n }, () => gen.next().value);
};

describe('makeTask', () => {
  it('has special numbers from 2 to 8, never neighbours, in the asked numbers; every key once', () => {
    for (const level of LEVELS)
      for (let seed = 0; seed < 300; seed++) {
        const rand = seeded(seed);
        let last: number[] | undefined;
        for (const mix of take(level, 6, seed)) {
          const { pad, twice, skip } = makeTask(mix, last, rand);
          expect([twice.length, skip.length]).toEqual([mix.twice, mix.skip]);
          const special = [...twice, ...skip].sort((a, b) => a - b);
          special.forEach((d, i) => {
            expect(d).toBeGreaterThanOrEqual(2);
            expect(d).toBeLessThanOrEqual(8);
            if (i) expect(d - special[i - 1]).toBeGreaterThan(1);
          });
          expect([...pad].sort().join('')).toBe('123456789');
          expect(pad.join('')).not.toBe('123456789');
          expect(pad).not.toEqual(last);
          last = pad;
        }
      }
  });

  it('실전: half of the trials with two double numbers, half with two left out', () => {
    for (let seed = 0; seed < 100; seed++) {
      const all = take('real', 20, seed);
      expect(all.every((m) => m.twice + m.skip === 3)).toBe(true);
      expect(all.filter((m) => m.twice === 2)).toHaveLength(10);
    }
    expect(take('twice', 3, 1)).toEqual(Array(3).fill({ twice: 1, skip: 0 }));
    expect(take('mixed', 3, 1)).toEqual(Array(3).fill({ twice: 1, skip: 1 }));
  });

  it('every number from 2 to 8 is special now and then', () => {
    const seen = new Set<number>();
    for (let seed = 0; seed < 200; seed++) for (const d of makeTask({ twice: 1, skip: 2 }, undefined, seeded(seed)).skip) seen.add(d);
    expect([...seen].sort()).toEqual([2, 3, 4, 5, 6, 7, 8]);
  });
});

describe('taps', () => {
  const task: Task = { pad: [5, 1, 9, 2, 8, 3, 7, 4, 6], twice: [3, 7], skip: [5] };

  it('go up from 1 to 9, double ones twice, the others left out', () => {
    expect(tapsOf(task)).toEqual([1, 2, 3, 3, 4, 6, 7, 7, 8, 9]);
    expect(tapsOf({ twice: [4], skip: [2, 8] })).toEqual([1, 3, 4, 4, 5, 6, 7, 9]);
  });

  it('exactly one key is right at any moment', () => {
    for (let seed = 0; seed < 200; seed++) {
      const x = makeTask({ twice: 1 + (seed % 2), skip: 2 - (seed % 2) }, undefined, seeded(seed));
      // counted key by key, without tapsOf
      const left = new Map(x.pad.map((d) => [d, x.skip.includes(d) ? 0 : x.twice.includes(d) ? 2 : 1]));
      for (let done = 0; ; done++) {
        const next = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((d) => left.get(d)! > 0);
        if (next === undefined) {
          expect(done).toBe(9 - x.skip.length + x.twice.length);
          break;
        }
        expect(x.pad.filter((d) => judge(x, done, d) === null)).toEqual([next]);
        left.set(next, left.get(next)! - 1);
      }
    }
  });

  it('names the mistake', () => {
    expect(judge(task, 0, 2)).toBe('order');
    expect(judge(task, 3, 4)).toBe('twice'); // 3 only once
    expect(judge(task, 4, 3)).toBe('twice'); // 3 a third time
    expect(judge(task, 5, 5)).toBe('skip');
    expect(judge(task, 5, 7)).toBe('order');
    expect(judge(task, 1, 1)).toBe('order'); // a single number twice
  });
});
