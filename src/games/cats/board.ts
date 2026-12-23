// The boards of 고양이 술래잡기 and what the answers say about the learner's certainty. No React here.
import { shuffled, type Rand } from '../kit';

export const CELLS = 36;

export interface CatBoard {
  /** cells (0-35, row by row) where a hamster was hiding */
  hams: number[];
  /** cells with a cat: as many as hamsters; the red and the blue one are among them */
  cats: number[];
  red: number;
  blue: number;
}

export type Amount = 'few' | 'many' | 'real';

/** few and many take turns, both grow: [hamsters, questions] */
const BLOCKS: [number, number][] = [[4, 2], [12, 3], [6, 2], [14, 3], [8, 2], [16, 3], [10, 2], [18, 3]];
const REAL = BLOCKS.flatMap(([hams, n]) => Array<number>(n).fill(hams));

/** Hamsters per question. Short plays get the same way from few to many in bigger steps. */
export function amounts(kind: Amount, n: number): number[] {
  if (kind === 'real') {
    if (n >= REAL.length) return Array.from({ length: n }, (_, i) => REAL[i % REAL.length]);
    // every block once, in their order, then the blocks of many a second time
    const left = BLOCKS.map((_, i) => Number(i < n));
    let more = n - BLOCKS.length;
    for (let i = 1; more > 0; i = (i + 2) % BLOCKS.length) {
      left[i]++;
      more--;
    }
    return BLOCKS.flatMap(([hams], i) => Array<number>(left[i]).fill(hams));
  }
  const steps = kind === 'few' ? [4, 6, 8] : [12, 14, 16, 18];
  return Array.from({ length: n }, (_, i) => steps[Math.floor((i * steps.length) / n)]);
}

/** For red and for blue separately it is a toss-up whether a hamster was there. */
export function makeBoard(count: number, rand: Rand = Math.random): CatBoard {
  const order = shuffled(rand, Array.from({ length: CELLS }, (_, i) => i));
  const hams = order.slice(0, count);
  const free = order.slice(count);
  const red = (rand() < 0.5 ? hams : free)[0];
  const blue = (rand() < 0.5 ? hams : free)[1];
  const others = shuffled(rand, order.filter((c) => c !== red && c !== blue));
  return { hams: [...hams].sort((a, b) => a - b), cats: [red, blue, ...others.slice(0, count - 2)].sort((a, b) => a - b), red, blue };
}

/** 4 = 아주 확실 … 1 = 잘 모름 */
export type Sure = 1 | 2 | 3 | 4;
/** what the answer keys give: y = 찾았다, n = 놓쳤다 */
export type Reply = `${'y' | 'n'}${Sure}`;
export const saysFound = (r: Reply): boolean => r[0] === 'y';
export const sureness = (r: Reply): Sure => Number(r[1]) as Sure;

export interface Judged {
  hams: number;
  color: 'red' | 'blue';
  /** a hamster was there */
  found: boolean;
  reply?: Reply;
}
export const isRight = (j: Judged): boolean => !!j.reply && saysFound(j.reply) === j.found;

/** Is part `a` of a play ([right, all]) weaker than part `b`? One mistake more is chance. */
export function isBehind(a?: [number, number], b?: [number, number]): boolean {
  if (!a || !b || a[1] < 4 || b[1] < 4) return false;
  return b[0] / b[1] - a[0] / a[1] >= 0.2 && a[1] - a[0] >= b[1] - b[0] + 2;
}

export interface Certainty {
  /** answers of the upper two degrees, of the lower two: [right, all] */
  sure: [number, number];
  unsure: [number, number];
  /** 확신 점검: how much more often the sure ones were right, in points; undefined with fewer than two of either kind */
  gain?: number;
}
export function certainty(all: Judged[]): Certainty {
  const count = (from: Sure, to: Sure): [number, number] => {
    const xs = all.filter((j) => j.reply && sureness(j.reply) >= from && sureness(j.reply) <= to);
    return [xs.filter(isRight).length, xs.length];
  };
  const sure = count(3, 4);
  const unsure = count(1, 2);
  if (sure[1] < 2 || unsure[1] < 2) return { sure, unsure };
  return { sure, unsure, gain: Math.round((sure[0] / sure[1] - unsure[0] / unsure[1]) * 100) };
}

const share = ([ok, n]: [number, number]): number => (n ? ok / n : 0);

/** Sure and often wrong: the first thing to be told. */
export function tooSure(all: Judged[]): string | undefined {
  const { sure } = certainty(all);
  if (sure[1] < 5 || share(sure) >= 0.7) return undefined;
  return `확신이 앞섰어요. 확실하다고 한 답 ${sure[1]}개 중 ${sure[1] - sure[0]}개가 틀렸어요. 또렷하게 본 자리만 확실을 눌러요.`;
}

/** Good news about the certainty. The difference alone does not tell it: by pure guessing it is often large. */
export function goodSense(all: Judged[]): string | undefined {
  const { sure, unsure, gain } = certainty(all);
  if (gain !== undefined && gain >= 15 && sure[1] >= 5 && share(sure) >= 0.8) return '확실하다고 한 답이 정말 잘 맞았어요. 지금처럼 본 만큼만 확실하다고 답하면 돼요.';
  if (unsure[1] >= 5 && share(unsure) >= 0.85) return '덜 확실하다고 한 답도 거의 맞았어요. 본 것을 조금 더 믿어도 돼요.';
  return undefined;
}
