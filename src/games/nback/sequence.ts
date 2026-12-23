// The order of the shapes. Three shapes per play; every judged shape has exactly one right answer.
import type { Rand } from '../kit';
import { int, shuffled } from '../kit';

/** same as two before · same as three before · neither */
export type Answer = 'two' | 'three' | 'none';

export interface Block {
  /** shapes that are only memorised at the start; also how far back the answers reach */
  back: 2 | 3;
  /** index of the shape (0-2), memorised ones first */
  shapes: number[];
  /** right answer per shape; undefined for the memorised ones */
  answers: (Answer | undefined)[];
}

/** longest run of the same answer */
const RUN: Record<2 | 3, Record<Answer, number>> = { 2: { two: 2, three: 0, none: 3 }, 3: { two: 2, three: 3, none: 2 } };

export function answerFor(shapes: number[], i: number, back: 2 | 3): Answer | null {
  const two = shapes[i] === shapes[i - 2];
  const three = back === 3 && shapes[i] === shapes[i - 3];
  if (two && three) return null; // could be answered in two ways
  return two ? 'two' : three ? 'three' : 'none';
}

/**
 * `n` judged shapes. Two back: a little more than half are the same, never the same shape twice in a row.
 * Two and three back: a third each, and from 12 on exactly one shape comes twice in a row (a trap: the answer is "none").
 * "none" can only follow a "two" (otherwise all three shapes are taken), so it never gets more than its third.
 * The place of the trap is drawn first, and an answer that is still wanted often is tried first: otherwise the trap
 * comes at the start and the answers of the last questions can be guessed.
 */
export function makeBlock(back: 2 | 3, n: number, rand: Rand = Math.random): Block {
  const quota: Record<Answer, number> = back === 2 ? { two: Math.round((n * 12) / 23), three: 0, none: 0 } : { two: Math.ceil(n / 3), three: Math.round(n / 3), none: 0 };
  quota.none = n - quota.two - quota.three;
  const first = shuffled(rand, [0, 1, 2]).slice(0, back);

  for (let round = 0; ; round++) {
    if (round > 500) throw new Error(`no order of ${n} shapes`);
    const trap = back === 3 && n >= 12 ? int(rand, back, back + n - 1) : -1;
    let steps = 0;
    const shapes = [...first];
    const answers: (Answer | undefined)[] = first.map(() => undefined);
    const left = { ...quota };
    // depth-first search with a random order of the shapes; starts over when it wanders too long
    const go = (): boolean => {
      const i = shapes.length;
      if (i === n + back) return true;
      if (++steps > 4000) return false;
      const next = [0, 1, 2].map((s) => {
        const a = answerFor([...shapes, s], i, back);
        return { s, a, first: a && left[a] ? rand() ** (1 / left[a]) : 0 };
      });
      for (const { s, a } of next.sort((x, y) => y.first - x.first)) {
        const again = s === shapes[i - 1];
        const run = RUN[back][a ?? 'none'];
        const tooLong = answers.slice(-run).filter((x) => x === a).length === run;
        if (a && left[a] > 0 && !tooLong && again === (i === trap) && (!again || a === 'none')) {
          left[a]--;
          shapes.push(s);
          answers.push(a);
          if (go()) return true;
          answers.pop();
          shapes.pop();
          left[a]++;
        }
      }
      return false;
    };
    if (go()) return { back, shapes, answers };
  }
}
