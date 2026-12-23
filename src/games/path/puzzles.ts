// Which puzzle comes when. The puzzles are in bank.json (made and checked by scripts/gen-paths.mjs); in play they are
// turned, mirrored, driven backwards and dealt to the three travellers at random, so that few look familiar.
import { oneOf, shuffled, type Rand } from '../kit';
import bank from './bank.json';
import { solutions, turnPort, type Fences, type Pair } from './field';

export type Level = 'easy' | 'normal' | 'hard';
/** travellers and smallest number of fences */
export type Kind = keyof typeof bank;

export interface Puzzle {
  kind: Kind;
  min: number;
  /** by traveller: 0 circle · 1 square · 2 triangle */
  pairs: Pair[];
  /** every answer with the smallest number of fences */
  answers: Fences[];
}

export const BANK = Object.fromEntries(Object.entries(bank).map(([k, v]) => [k, v.split(' ')])) as Record<Kind, string[]>;

export function read(text: string): Pair[] {
  const ports = [...text].map((c) => c.charCodeAt(0) - 97);
  return ports.flatMap((p, i): Pair[] => (i % 2 ? [] : [[p, ports[i + 1]]]));
}

type Mix = Partial<Record<Kind, number>>;
/** from which puzzle on · how often each kind comes, in per cent */
const CURVE: Record<Level, [from: number, mix: Mix][]> = {
  easy: [
    [1, { '2:2': 100 }],
    [4, { '2:2': 20, '2:3': 50, '2:4': 30 }],
  ],
  // also 실전
  normal: [
    [1, { '2:2': 30, '3:2': 20, '2:3': 30, '3:3': 20 }],
    [7, { '2:3': 15, '2:4': 20, '3:3': 35, '3:4': 30 }],
    [13, { '2:4': 10, '3:4': 40, '3:5': 35, '3:6': 15 }],
    [19, { '3:4': 20, '3:5': 40, '3:6': 40 }],
  ],
  hard: [[1, { '3:4': 30, '3:5': 40, '3:6': 30 }]],
};

export function kindFor(level: Level, nth: number, rand: Rand): Kind {
  const mix = CURVE[level].findLast(([from]) => nth >= from)![1];
  let dice = rand() * 100;
  for (const [kind, share] of Object.entries(mix)) if ((dice -= share) < 0) return kind as Kind;
  return Object.keys(mix).at(-1) as Kind;
}

/** Puzzles for one play: the next one gets harder with its number, none comes twice. */
export function puzzles(level: Level, rand: Rand = Math.random): () => Puzzle {
  const used = new Set<string>();
  let nth = 0;
  return () => {
    const kind = kindFor(level, ++nth, rand);
    const text = oneOf(rand, BANK[kind].filter((x) => !used.has(x)));
    used.add(text);
    const way = Math.floor(rand() * 8);
    const turned = read(text).map((p) => p.map((x) => turnPort(x, way)) as Pair);
    const pairs = shuffled(rand, turned).map(([a, b]): Pair => (rand() < 0.5 ? [a, b] : [b, a]));
    const min = Number(kind[2]);
    return { kind, min, pairs, answers: solutions(pairs, min) };
  };
}
