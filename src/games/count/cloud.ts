// Where the words of one half stand. No DOM: the size of the words comes from outside.
import { oneOf, shuffled, type Rand } from '../kit';

/** the sizes at a picture of 374 × 420 px */
export const SIZES = [19, 14, 11] as const;
const GAP = 3;

export interface Spot {
  /** middle of the word */
  x: number;
  y: number;
  /** font size in px */
  size: number;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Sizes for a picture of this size: letters shrink and grow with it, but stay readable. */
export function sizesFor(w: number, h: number): number[] {
  const k = Math.min(1.35, Math.sqrt((w * h) / (374 * 420)));
  return SIZES.map((s) => Math.max(10, s * k));
}

/** A size for every word by chance: now and then the side with fewer words is the darker one. */
export const mixed = (n: number, sizes: readonly number[], rand: Rand): number[] => Array.from({ length: n }, () => oneOf(rand, sizes)).sort((a, b) => b - a);

/** How dark a half looks. */
export const inkIn = (spots: readonly Spot[]): number => spots.reduce((sum, s) => sum + s.size ** 2, 0);

/** For beginners a third of each size. One left over is a middle one, two are a large and a small one: the mean ink stays. */
export function shares(n: number, sizes: readonly number[]): number[] {
  const [large, mid, small] = sizes;
  const extra = n % 3 === 1 ? [mid] : n % 3 === 2 ? [large, small] : [];
  return [...sizes.flatMap((s) => Array<number>(Math.floor(n / 3)).fill(s)), ...extra].sort((a, b) => b - a);
}

/**
 * Words of these sizes (large ones first) in `box`, at random places without touching. `em` = width and height of the
 * ink of a word at font size 1 (the same for both halves, so that neither gets more air). The half is thought of as
 * 2 × 3 fields that take turns: both halves are filled evenly however many words they hold.
 */
export function cloud(list: readonly number[], box: Box, em: { w: number; h: number }, rand: Rand = Math.random): Spot[] {
  const fields = Array.from({ length: 6 }, (_, i) => ({ x: (i % 2) / 2, y: Math.floor(i / 2) / 3 }));

  for (let round = 0; ; round++) {
    // cannot happen in a picture of the size of a phone; ends the search in a tiny one
    const shrink = round < 20 ? 1 : 0.95 ** (round - 19);
    const gap = GAP * shrink;
    const spots: Spot[] = [];
    let turn: typeof fields = [];
    const free = (s: Spot) =>
      spots.every((o) => Math.abs(o.x - s.x) >= ((o.size + s.size) * em.w) / 2 + gap || Math.abs(o.y - s.y) >= ((o.size + s.size) * em.h) / 2 + gap);

    const full = list.some((wanted) => {
      if (!turn.length) turn = shuffled(rand, fields);
      const field = turn.pop()!;
      const size = wanted * shrink;
      const [iw, ih] = [box.w - size * em.w, box.h - size * em.h];
      for (let k = 0; k < 260; k++) {
        const inField = k < 60;
        const s = {
          x: box.x + (size * em.w) / 2 + iw * (inField ? field.x + rand() / 2 : rand()),
          y: box.y + (size * em.h) / 2 + ih * (inField ? field.y + rand() / 3 : rand()),
          size,
        };
        if (free(s)) return void spots.push(s);
      }
      return true;
    });
    if (!full || round > 120) return spots;
  }
}
