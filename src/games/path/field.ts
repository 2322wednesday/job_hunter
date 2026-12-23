// The field of 길 만들기: 5 × 5 cells, diagonal fences, straight travellers. Also used by scripts/gen-paths.mjs in
// Node: keep explicit .ts extensions here and TypeScript that can simply be erased.

export const SIZE = 5;
export const CELLS = SIZE * SIZE;
/** 0-4 top (left to right) · 5-9 right (top to bottom) · 10-14 bottom (left to right) · 15-19 left (top to bottom) */
export const PORTS = 4 * SIZE;

/** nothing · `/` · `\` */
export type Fence = 0 | 1 | 2;
/** 25 cells, row by row */
export type Fences = Fence[];
/** where a traveller comes in, where it has to leave */
export type Pair = [from: number, to: number];

/** up · right · down · left */
export type Dir = 0 | 1 | 2 | 3;
/** direction after a cell: both sides of a fence reflect */
export const TURN: Record<Fence, readonly Dir[]> = { 0: [0, 1, 2, 3], 1: [1, 0, 3, 2], 2: [3, 2, 1, 0] };

export const noFences = (): Fences => Array<Fence>(CELLS).fill(0);
export const countFences = (f: readonly Fence[]): number => f.reduce<number>((n, x) => n + (x ? 1 : 0), 0);

/** first cell and direction behind a port */
export function enter(port: number): { cell: number; dir: Dir } {
  const i = port % SIZE;
  if (port < 5) return { cell: i, dir: 2 };
  if (port < 10) return { cell: i * SIZE + SIZE - 1, dir: 3 };
  if (port < 15) return { cell: (SIZE - 1) * SIZE + i, dir: 0 };
  return { cell: i * SIZE, dir: 1 };
}

/** the next cell, or −1 − port when the traveller leaves the field */
const NEXT: number[] = Array.from({ length: CELLS * 4 }, (_, k) => {
  const cell = k >> 2;
  const row = Math.floor(cell / SIZE);
  const col = cell % SIZE;
  switch (k & 3) {
    case 0:
      return row > 0 ? cell - SIZE : -1 - col;
    case 1:
      return col < SIZE - 1 ? cell + 1 : -1 - (5 + row);
    case 2:
      return row < SIZE - 1 ? cell + SIZE : -1 - (10 + col);
    default:
      return col > 0 ? cell - 1 : -1 - (15 + row);
  }
});

export interface Route {
  /** the port where it leaves; there is always one, a way from the edge never runs in circles */
  exit: number;
  /** cells in the order of the way; a cell can come twice */
  cells: number[];
}

export function trace(fences: readonly Fence[], port: number): Route {
  let { cell, dir } = enter(port);
  const cells: number[] = [];
  for (;;) {
    cells.push(cell);
    dir = TURN[fences[cell]][dir];
    const next = NEXT[cell * 4 + dir];
    if (next < 0) return { exit: -1 - next, cells };
    cell = next;
  }
}

export const arrives = (fences: readonly Fence[], [from, to]: Pair): boolean => trace(fences, from).exit === to;
export const solved = (fences: readonly Fence[], pairs: readonly Pair[]): boolean => pairs.every((p) => arrives(fences, p));

/**
 * All answers with at most `limit` fences in which no fence is useless. A traveller is followed cell by cell; a cell that
 * nobody has seen yet is tried empty, with `/` and with `\`, and stays like that for everybody who comes later.
 * So every answer is found exactly once.
 */
export function solutions(pairs: readonly Pair[], limit: number): Fences[] {
  const OPEN = 3;
  const board = new Uint8Array(CELLS).fill(OPEN);
  const start = pairs.map(([from]) => enter(from));
  const found: Fences[] = [];

  const go = (i: number, cell: number, dir: Dir, used: number): void => {
    let seen = board[cell];
    while (seen !== OPEN) {
      dir = TURN[seen as Fence][dir];
      const next = NEXT[cell * 4 + dir];
      if (next < 0) return leave(i, -1 - next, used);
      cell = next;
      seen = board[cell];
    }
    for (let f = 0; f < (used < limit ? 3 : 1); f++) {
      board[cell] = f;
      const d = TURN[f as Fence][dir];
      const next = NEXT[cell * 4 + d];
      if (next < 0) leave(i, -1 - next, used + (f ? 1 : 0));
      else go(i, next, d, used + (f ? 1 : 0));
    }
    board[cell] = OPEN;
  };
  const leave = (i: number, port: number, used: number): void => {
    if (port !== pairs[i][1]) return;
    if (i + 1 < pairs.length) go(i + 1, start[i + 1].cell, start[i + 1].dir, used);
    else found.push(Array.from(board, (f) => (f === OPEN ? 0 : f) as Fence));
  };
  go(0, start[0].cell, start[0].dir, 0);
  return found;
}

/** The smallest number of fences and every answer with that many; null when more than `max` would be needed. */
export function solve(pairs: readonly Pair[], max: number): { min: number; answers: Fences[] } | null {
  for (let min = 0; min <= max; min++) {
    const answers = solutions(pairs, min);
    if (answers.length) return { min, answers };
  }
  return null;
}

/** The answer that has most in common with `mine`. */
export function closest(answers: readonly Fences[], mine: readonly Fence[]): Fences {
  const far = (a: Fences) => a.reduce<number>((n, f, i) => n + (f === mine[i] ? 0 : 1), 0);
  return answers.reduce((a, b) => (far(b) < far(a) ? b : a));
}

// ---------------------------------------------------------------- turning and mirroring a puzzle
/** Port after one of the 8 ways to turn or mirror the square: bit 0-1 = quarter turns clockwise, bit 2 = mirrored first. */
export function turnPort(port: number, way: number): number {
  let side = Math.floor(port / SIZE);
  let i = port % SIZE;
  if (way & 4) {
    // left ↔ right; top and bottom are counted the other way round
    if (side % 2) side = 4 - side;
    else i = SIZE - 1 - i;
  }
  for (let k = way & 3; k > 0; k--) {
    // top → right → bottom → left → top
    if (side % 2) i = SIZE - 1 - i;
    side = (side + 1) % 4;
  }
  return side * SIZE + i;
}
