// The 16 ways a figure can lie: turned in steps of 45°, mirrored or not. Every step acts on what is seen, not on the
// figure's own axes.
import { shuffled, type Rand } from '../kit';

export interface Look {
  /** mirrored left ↔ right, before it is turned */
  m: 0 | 1;
  /** turned clockwise by k × 45° */
  k: number;
}

/** left 45° · right 45° · left ↔ right · top ↔ bottom */
export type Op = 'L' | 'R' | 'H' | 'V';
export const OPS: readonly Op[] = ['L', 'R', 'H', 'V'];

const mod8 = (n: number) => ((n % 8) + 8) % 8;

export function turn({ m, k }: Look, op: Op): Look {
  switch (op) {
    case 'L':
      return { m, k: mod8(k - 1) };
    case 'R':
      return { m, k: mod8(k + 1) };
    case 'H':
      return { m: m ? 0 : 1, k: mod8(-k) };
    case 'V':
      return { m: m ? 0 : 1, k: mod8(4 - k) };
  }
}
export const after = (from: Look, steps: readonly Op[]): Look => steps.reduce(turn, from);
export const same = (a: Look, b: Look): boolean => a.m === b.m && a.k === b.k;

/** What is wrong with a look: it lies on the other side of the mirror, or only at another angle. */
export const slip = (mine: Look, target: Look): 'mirror' | 'angle' | undefined => (mine.m !== target.m ? 'mirror' : mine.k !== target.k ? 'angle' : undefined);

const id = (l: Look) => l.m * 8 + l.k;

/** Every shortest way between two looks (one empty way when they are equal). Never longer than 3. */
export function shortest(from: Look, to: Look): Op[][] {
  let front: { look: Look; way: Op[] }[] = [{ look: from, way: [] }];
  const seen = new Set<number>();
  for (;;) {
    const hits = front.filter((x) => same(x.look, to));
    if (hits.length) return hits.map((x) => x.way);
    for (const x of front) seen.add(id(x.look));
    front = front.flatMap((x) => OPS.map((op) => ({ look: turn(x.look, op), way: [...x.way, op] }))).filter((x) => !seen.has(id(x.look)));
  }
}

// ---------------------------------------------------------------- what a question asks for
interface Need {
  steps: 2 | 3;
  mirror: boolean;
}
const UPRIGHT: Look = { m: 0, k: 0 };
/** the 11 changes that take 2 or 3 steps, as one way to do each of them */
const CHANGES = [0, 1]
  .flatMap((m) => Array.from({ length: 8 }, (_, k) => ({ m, k }) as Look))
  .map((to) => ({ way: shortest(UPRIGHT, to)[0], mirror: to.m === 1 }))
  .filter((c) => c.way.length >= 2);

/** 20 questions: 11 with three steps, 12 with a mirror */
const BAG: Need[] = [
  ...Array<Need>(4).fill({ steps: 3, mirror: false }),
  ...Array<Need>(7).fill({ steps: 3, mirror: true }),
  ...Array<Need>(4).fill({ steps: 2, mirror: false }),
  ...Array<Need>(5).fill({ steps: 2, mirror: true }),
];

export interface Question<F> {
  figure: F;
  start: Look;
  target: Look;
  min: number;
  mirror: boolean;
}

/** Questions without end, none twice. `figure` gives the next picture; `gentle`: the first question takes two steps. */
export function questions<F extends string | number>(figure: () => F, rand: Rand = Math.random, gentle = false): () => Question<F> {
  let bag: Need[] = [];
  const asked = new Set<string>();
  return () => {
    if (!bag.length) bag = shuffled(rand, BAG);
    const at = gentle && !asked.size ? bag.findIndex((n) => n.steps === 2) : 0;
    const [need] = bag.splice(at, 1);
    const fitting = CHANGES.filter((c) => c.way.length === need.steps && c.mirror === need.mirror);
    for (let tries = 0; ; tries++) {
      const fig = figure();
      const start: Look = { m: rand() < 0.5 ? 0 : 1, k: Math.floor(rand() * 8) };
      const target = after(start, fitting[Math.floor(rand() * fitting.length)].way);
      const name = `${fig} ${id(start)} ${id(target)}`;
      if (asked.has(name) && tries < 200) continue;
      asked.add(name);
      return { figure: fig, start, target, min: need.steps, mirror: need.mirror };
    }
  };
}
