// Block figures: 6-8 joined cells of a 4 × 4 grid, as a bit mask (bit row × 4 + column). None of them looks like itself,
// or nearly so, after a quarter turn or in a mirror: otherwise a question could have two answers.
import { int, oneOf, type Rand } from '../kit';

export type Cell = [row: number, col: number];

export const cellsOf = (mask: number): Cell[] => Array.from({ length: 16 }, (_, i): Cell => [i >> 2, i & 3]).filter((_, i) => mask & (1 << i));

/** how many cells the two pictures share when one is laid on the other as well as possible */
function overlap(a: Cell[], b: Cell[]): number {
  const shifts = new Map<number, number>();
  for (const [r, c] of a) for (const [s, d] of b) shifts.set((r - s) * 16 + c - d, (shifts.get((r - s) * 16 + c - d) ?? 0) + 1);
  return Math.max(...shifts.values());
}

/** the other 7 ways to turn by quarters and to mirror */
const copies = (cells: Cell[]): Cell[][] => {
  const quarter = (x: Cell[]): Cell[] => x.map(([r, c]) => [c, 3 - r]);
  const mirror = (x: Cell[]): Cell[] => x.map(([r, c]) => [r, 3 - c]);
  const turned = [cells];
  for (let i = 0; i < 3; i++) turned.push(quarter(turned[i]));
  return [...turned.slice(1), ...turned.map(mirror)];
};

/** cells that lie elsewhere in the most similar copy */
export function distinct(mask: number): number {
  const cells = cellsOf(mask);
  return cells.length - Math.max(...copies(cells).map((c) => overlap(cells, c)));
}

const joined = (mask: number, i: number): boolean =>
  !!((i > 3 && mask & (1 << (i - 4))) || (i < 12 && mask & (1 << (i + 4))) || (i & 3 && mask & (1 << (i - 1))) || ((i & 3) < 3 && mask & (1 << (i + 1))));

export function isFigure(mask: number): boolean {
  const cells = cellsOf(mask);
  if (cells.length < 6 || cells.length > 8) return false;
  let part = mask & -mask;
  for (let grown = true; grown; ) {
    grown = false;
    for (let i = 0; i < 16; i++)
      if (mask & (1 << i) && !(part & (1 << i)) && joined(part, i)) {
        part |= 1 << i;
        grown = true;
      }
  }
  // as large as the grid in one direction and never a thin line, so that all figures have about the same size
  const span = (xs: number[]) => Math.max(...xs) - Math.min(...xs) + 1;
  const [h, w] = [span(cells.map((c) => c[0])), span(cells.map((c) => c[1]))];
  return part === mask && Math.max(h, w) === 4 && Math.min(h, w) >= 3 && distinct(mask) >= 2;
}

/** the same text for a figure and its turned and mirrored copies */
export function nameOf(mask: number): string {
  const cells = cellsOf(mask);
  return [cells, ...copies(cells)]
    .map((x) => {
      const [top, left] = [Math.min(...x.map((c) => c[0])), Math.min(...x.map((c) => c[1]))];
      return x.map(([r, c]) => (r - top) * 4 + c - left).sort((a, b) => a - b).join(' ');
    })
    .sort()[0];
}

/** Another figure on every call; turned and mirrored copies count as the same one. There are about 100. */
export function blockFigures(rand: Rand = Math.random): () => number {
  const used = new Set<string>();
  return () => {
    for (let tries = 1; ; tries++) {
      if (tries % 2000 === 0) used.clear(); // all of them were used
      if (tries > 20_000) throw new Error('no block figure');
      const n = int(rand, 6, 8);
      let mask = 1 << int(rand, 0, 15);
      for (let k = 1; k < n; k++) mask |= 1 << oneOf(rand, Array.from({ length: 16 }, (_, i) => i).filter((i) => !(mask & (1 << i)) && joined(mask, i)));
      if (!isFigure(mask) || used.has(nameOf(mask))) continue;
      used.add(nameOf(mask));
      return mask;
    }
  };
}
