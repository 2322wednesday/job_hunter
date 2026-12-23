// How many words there are on each side.
import { int, median, oneOf, shuffled, type Rand } from '../kit';

export type Side = 'left' | 'right';
export type Level = 'easy' | 'real' | 'fit';
/** [left, right] */
export type Counts = [number, number];

export const MIN = 15;
export const MAX = 45;
/** from this ratio on the difference is "large" */
export const CLEAR = 1.15;

export const ratio = ([a, b]: Counts): number => Math.max(a, b) / Math.min(a, b);
export const more = ([a, b]: Counts): Side | null => (a === b ? null : a > b ? 'left' : 'right');

/** All [fewer, more] inside MIN..MAX. */
const ALL: [number, number][] = [];
for (let lo = MIN; lo < MAX; lo++) for (let hi = lo + 1; hi <= MAX; hi++) ALL.push([lo, hi]);

/** Fewer and more, with a ratio close to `r`; any size that whole numbers allow. */
export function countsFor(r: number, rand: Rand = Math.random): [number, number] {
  const off = ([lo, hi]: [number, number]) => Math.abs(hi / lo - r) / (r - 1);
  const near = ALL.filter((p) => off(p) <= 0.12);
  return near.length >= 3 ? oneOf(rand, near) : [...ALL].sort((a, b) => off(a) - off(b))[int(rand, 0, 2)];
}

/** Left and right equally often, never more than three times in a row. */
export function sides(n: number, rand: Rand = Math.random): Side[] {
  const half = Array.from({ length: n }, (_, i): Side => (i % 2 ? 'left' : 'right'));
  if (n % 2 && rand() < 0.5) half[n - 1] = 'left';
  let out = shuffled(rand, half);
  for (let i = 0; i < 300 && /(left){4}|(right){4}/.test(out.join('')); i++) out = shuffled(rand, half);
  return out;
}

const put = ([lo, hi]: [number, number], s: Side): Counts => (s === 'left' ? [hi, lo] : [lo, hi]);
/** goes evenly from `a` to `b` */
const slope = (a: number, b: number, i: number, n: number) => (n > 1 ? a + ((b - a) * i) / (n - 1) : a);

/** The 46 questions of 실전: two obvious ones, then closer and closer; four of them are ties. */
export function realCounts(rand: Rand = Math.random): Counts[] {
  const side = sides(42, rand);
  const out = side.map((s, i) => put(countsFor(i < 2 ? 2 : slope(1.2, 1.1, i - 2, 40) + (rand() - 0.5) * 0.03, rand), s));
  // ties: spread over four stretches of the rest, never next to each other
  for (let k = 3; k >= 0; k--) {
    const at = 5 + k * 9 + int(rand, 0, 8);
    const size = Math.round(out[at].reduce((a, b) => a + b) / 2);
    out.splice(at, 0, [size, size]);
  }
  return out;
}

/** 연습 without the staircase. No ties: every question has an answer to learn from. */
export function practiceCounts(level: 'easy' | 'real', n: number, rand: Rand = Math.random): Counts[] {
  const [from, to] = level === 'easy' ? [1.7, 1.3] : [1.2, 1.1];
  return sides(n, rand).map((s, i) => put(countsFor(slope(from, to, i, n), rand), s));
}

/**
 * 맞춤: a staircase on the excess (ratio − 1). Two right answers in a row make the next question closer, one wrong
 * answer makes it wider by the same factor; so it settles where about 71 % are right.
 */
export class Stairs {
  excess = 0.4;
  private streak = 0;
  private dir = 0;
  private turns: number[] = [];

  next(side: Side, rand: Rand = Math.random): Counts {
    return put(countsFor(1 + this.excess, rand), side);
  }

  answer(ok: boolean): void {
    if (ok && ++this.streak < 2) return;
    this.streak = 0;
    const dir = ok ? -1 : 1;
    if (this.dir && dir !== this.dir) this.turns.push(this.excess);
    this.dir = dir;
    // big steps until the first turn, then small ones
    this.excess = Math.min(1, Math.max(0.03, this.excess * (this.turns.length ? 1.25 : 1.5) ** dir));
  }

  /** The excess the learner can just tell apart; unknown before enough turns. */
  limit(): number | undefined {
    if (this.turns.length < 4) return undefined;
    const late = this.turns.slice(2); // the first ones still depend on where it began
    // an even number of turns: as many upper as lower ones
    const even = late.slice(late.length % 2);
    return Math.exp(even.reduce((s, x) => s + Math.log(x), 0) / even.length);
  }
}

/** One side that is taken when unsure: 8 or more wrong or tied answers, 70 % of them on it. */
export function leaning(unsure: Side[]): Side | undefined {
  if (unsure.length < 8) return undefined;
  const left = unsure.filter((s) => s === 'left').length / unsure.length;
  return left >= 0.7 ? 'left' : left <= 0.3 ? 'right' : undefined;
}

export const seconds = (ms: number[]): string | undefined => {
  const m = median(ms);
  return m === undefined ? undefined : `${(m / 1000).toFixed(1)}초`;
};
