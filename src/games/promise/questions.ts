// The questions of 약속 정하기. An item is a number: day 0-6, place 0-15, dish 0-24, or the bus number itself.
import { int, oneOf, shuffled, type Rand } from '../kit';

export type Kind = 'day' | 'place' | 'menu' | 'bus';
export const KINDS: readonly Kind[] = ['day', 'place', 'menu', 'bus'];

export interface Ask {
  kind: Kind;
  /** what the three friends show, in the order on the screen */
  lists: number[][];
  /** what can be tapped, in the order on the screen */
  options: number[];
  /** day, place, menu: the one thing in all three lists; bus: the one number in none */
  answer: number;
}

export const DAYS = ['월', '화', '수', '목', '금', '토', '일'];
export const DISHES = 25;
/** dishes of the first half of a round; the last five join in the harder half */
export const EASY_DISHES = 20;
/** colour families: red, yellow, brown, green, white, in this order over and over */
export const family = (dish: number): number => dish % 5;
/** place = quarter × 4 + building; both 0-3: top left, top right, bottom left, bottom right */
export const quarter = (place: number): number => place >> 2;

const TRIES = 2000;
function until<T>(make: () => T | null): T {
  for (let i = 0; i < TRIES; i++) {
    const x = make();
    if (x) return x;
  }
  throw new Error('no question found');
}

/**
 * Three lists of `size` with one common item, `pairs` items that two friends share, and items of one friend.
 * The common item never stands at the same position in two lists in a row.
 */
function lists(rand: Rand, size: number, common: number, pairs: number[], singles: number[]): number[][] {
  return until(() => {
    const out: number[][] = [[common], [common], [common]];
    for (const p of pairs) {
      const alone = int(rand, 0, 2);
      out.forEach((l, f) => f !== alone && l.push(p));
    }
    if (out.some((l) => l.length > size)) return null;
    const rest = shuffled(rand, singles);
    for (const l of out) while (l.length < size) l.push(rest.pop()!);
    const mixed = out.map((l) => shuffled(rand, l));
    const at = mixed.map((l) => l.indexOf(common));
    return at[0] !== at[1] && at[1] !== at[2] ? mixed : null;
  });
}

function day(rand: Rand, hard: boolean, last?: number): Ask {
  const week = [0, 1, 2, 3, 4, 5, 6];
  const [answer, ...others] = until(() => {
    const w = shuffled(rand, week);
    return w[0] === last ? null : w;
  });
  // 3 each: 6 places for six days · 4 each: 9 places for six days, so at least three are shared by two
  const pairs = hard ? int(rand, 3, 4) : int(rand, 1, 2);
  const singles = (hard ? 9 : 6) - pairs * 2;
  return { kind: 'day', answer, options: week, lists: lists(rand, hard ? 4 : 3, answer, others.slice(0, pairs), others.slice(pairs, pairs + singles)) };
}

/** Each friend lights at most one building per quarter; at least one building is shared by just two. */
function place(rand: Rand, hard: boolean, last?: number): Ask {
  return until(() => {
    const answer = int(rand, 0, 15);
    if (answer === last) return null;
    const others = [0, 1, 2, 3].filter((q) => q !== quarter(answer));
    const all = [0, 1, 2].map(() => {
      const more = shuffled(rand, others).slice(0, hard ? 3 : 2);
      return [answer, ...more.map((q) => q * 4 + int(rand, 0, 3))].sort((a, b) => a - b);
    });
    const times = (p: number) => all.filter((l) => l.includes(p)).length;
    const seen = [...new Set(all.flat())];
    if (seen.some((p) => p !== answer && times(p) === 3) || !seen.some((p) => times(p) === 2)) return null;
    return { kind: 'place', answer, options: Array.from({ length: 16 }, (_, i) => i), lists: all };
  });
}

/**
 * Options are exactly the dishes that appeared: 6 (1 common, 1 of two, 4 single) or 8 (1, 2, 5). The harder 8 are four
 * dishes each of two colour families: every dish has three that look like it, and no colour gives the answer away.
 */
function menu(rand: Rand, hard: boolean, last?: number): Ask {
  const pool = Array.from({ length: hard ? DISHES : EASY_DISHES }, (_, i) => i);
  const answer = oneOf(rand, pool.filter((d) => d !== last));
  const same = shuffled(rand, pool.filter((d) => d !== answer && family(d) === family(answer)));
  const other = shuffled(rand, pool.filter((d) => family(d) !== family(answer)));
  const decoys: number[] = [];
  if (hard) decoys.push(...same.slice(0, 3), ...other.filter((d) => family(d) === family(other[0])).slice(0, 4));
  else while (decoys.length < 5) decoys.push(((rand() < 1 / 5 ? same : other).pop() ?? other.pop())!);
  const mixed = shuffled(rand, decoys);
  const pairs = hard ? 2 : 1;
  return {
    kind: 'menu',
    answer,
    options: shuffled(rand, [answer, ...decoys]),
    lists: lists(rand, hard ? 4 : 3, answer, mixed.slice(0, pairs), mixed.slice(pairs)),
  };
}

/** One 1-digit, three 2-digit, one or two 3-digit numbers. The answer is a fake of the same length made of digits that were seen. */
function bus(rand: Rand, hard: boolean): Ask {
  return until(() => {
    const some = (n: number, lo: number, hi: number) => {
      const got = new Set<number>();
      while (got.size < n) got.add(int(rand, lo, hi));
      return [...got];
    };
    const shown = shuffled(rand, [...some(1, 1, 9), ...some(3, 10, 99), ...some(hard ? 2 : 1, 100, 999)]);
    const gone = oneOf(rand, shown);
    const digits = [...shown.join('')];
    // every digit is used once: otherwise a fake would show doubles (33, 399) more often than the others
    const answer = Number(shuffled(rand, digits).slice(0, String(gone).length).join(''));
    if (String(answer).length !== String(gone).length || answer === 0 || shown.includes(answer)) return null;
    const cut = hard ? [2, 4] : [2, 3];
    return {
      kind: 'bus',
      answer,
      options: shuffled(rand, shown.map((n) => (n === gone ? answer : n))),
      lists: [shown.slice(0, cut[0]), shown.slice(cut[0], cut[1]), shown.slice(cut[1])],
    };
  });
}

const MAKE: Record<Kind, (rand: Rand, hard: boolean, last?: number) => Ask> = { day, place, menu, bus };

/** `last` = the answer before: it is not the answer again. */
export const makeAsk = (kind: Kind, hard: boolean, last?: number, rand: Rand = Math.random): Ask => MAKE[kind](rand, hard, last);

/** From the sixth question of a round on every friend shows one thing more. */
export const isHard = (i: number): boolean => i >= 5;
