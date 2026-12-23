// The shuffled pad of round 2: its rule, the taps it asks for, and what a wrong tap means.
import type { Rand } from '../kit';
import { oneOf, shuffled } from '../kit';

/** 연습: one number twice · one twice and one left out · 실전: three special numbers */
export type Level = 'twice' | 'mixed' | 'real';
/** how many numbers are special */
export interface Mix {
  twice: number;
  skip: number;
}

export interface Task {
  /** digit on each key, row by row */
  pad: number[];
  twice: number[];
  skip: number[];
}

export type Fail = 'early' | 'other' | 'twice' | 'skip' | 'order';

export const ORDER: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/** The mix of every trial. 실전: as many "two twice, one out" as "one twice, two out", never far from half. */
export function* mixes(level: Level, rand: Rand = Math.random): Generator<Mix, never> {
  for (;;) {
    if (level === 'twice') yield { twice: 1, skip: 0 };
    else if (level === 'mixed') yield { twice: 1, skip: 1 };
    else yield* shuffled(rand, [{ twice: 2, skip: 1 }, { twice: 1, skip: 2 }]);
  }
}

/** every choice of n numbers from 2-8 without neighbours */
function apart(n: number, from = 2): number[][] {
  if (!n) return [[]];
  const out: number[][] = [];
  for (let d = from; d <= 8; d++) for (const rest of apart(n - 1, d + 2)) out.push([d, ...rest]);
  return out;
}

const same = (a: readonly number[], b: readonly number[]) => a.every((x, i) => x === b[i]);

export function makeTask({ twice, skip }: Mix, last: readonly number[] = ORDER, rand: Rand = Math.random): Task {
  const special = shuffled(rand, oneOf(rand, apart(twice + skip)));
  const up = (xs: number[]) => xs.sort((a, b) => a - b);
  let pad = shuffled(rand, ORDER);
  // never the normal order, never the pad from before
  while (same(pad, ORDER) || same(pad, last)) pad = [...pad.slice(1), pad[0]];
  return { pad, twice: up(special.slice(0, twice)), skip: up(special.slice(twice)) };
}

/** All taps in order: 1 2 3 3 4 6 … */
export const tapsOf = ({ twice, skip }: Pick<Task, 'twice' | 'skip'>): number[] => ORDER.flatMap((d) => (skip.includes(d) ? [] : twice.includes(d) ? [d, d] : [d]));

/** What is wrong with this tap after `done` right ones; null = it is right. */
export function judge(task: Task, done: number, tap: number): Fail | null {
  const taps = tapsOf(task);
  if (tap === taps[done]) return null;
  if (task.skip.includes(tap)) return 'skip';
  const before = taps[done - 1];
  // left a double number after one tap, or tapped it a third time
  if (before !== undefined && (taps[done] === before || (tap === before && task.twice.includes(tap)))) return 'twice';
  return 'order';
}
