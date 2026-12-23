// Small pixel faces for the games: a hamster in the colours of Hamchiz and a grey cat. 16 × 16 pixels.
// They differ in outline first (round ears and cheeks; pointed ears and whiskers), then in colour.
import { memo } from 'react';

export type FaceLook = 'plain' | 'happy' | 'oh';

export interface FaceProps {
  /** CSS px of the square; without it the face fills its box */
  size?: number;
  look?: FaceLook;
}

/** key → colour; K is the outline */
export type Palette = Record<string, string>;
/** [x, y, key]: one pixel over the plain face */
export type Dot = [x: number, y: number, key: string];

export interface FaceArt {
  rows: string[];
  colors: Palette;
  looks?: Partial<Record<FaceLook, Dot[]>>;
}

const HAM: FaceArt = {
  colors: { K: '#4a2b1a', O: '#f0bf56', S: '#d6a03e', D: '#9c8242', C: '#fff8ea', P: '#f4a3ad', B: '#ff9d8c', E: '#2c1a10', H: '#ffffff', M: '#b8384e' },
  rows: [
    '..KKK......KKK..',
    '.KOOOK....KOOOK.',
    'KOPPOKKKKKKOPPOK',
    'KOPPOODDDDOOPPOK',
    'KOOOOODDDDOOOOOK',
    '.KKOOOODDOOOOKK.',
    '.KOOOOODDOOOOOK.',
    '.KOHEOOOOOOEHOK.',
    'KOOEEOOOOOOEEOOK',
    'KOOEEOCPPCOEEOOK',
    'KBBCCKCKKCKCCBBK',
    'KBBCCCKCCKCCCBBK',
    'KOCCCCCCCCCCCCSK',
    'KOOCCCCCCCCCCSSK',
    '.KKOOCCCCCCSSKK.',
    '...KKKKKKKKKK...',
  ],
  looks: {
    happy: [[3, 7, 'O'], [4, 7, 'E'], [11, 7, 'E'], [12, 7, 'O'], [3, 8, 'E'], [4, 8, 'O'], [5, 8, 'E'], [10, 8, 'E'], [11, 8, 'O'], [12, 8, 'E'], [3, 9, 'O'], [4, 9, 'O'], [11, 9, 'O'], [12, 9, 'O'], [6, 10, 'K'], [9, 10, 'K'], [6, 11, 'K'], [7, 11, 'M'], [8, 11, 'M'], [9, 11, 'K'], [7, 12, 'K'], [8, 12, 'K']],
    oh: [[5, 10, 'C'], [10, 10, 'C'], [6, 11, 'K'], [9, 11, 'K'], [7, 11, 'M'], [8, 11, 'M'], [6, 12, 'K'], [9, 12, 'K'], [7, 12, 'M'], [8, 12, 'M'], [7, 13, 'K'], [8, 13, 'K'], [3, 6, 'H'], [4, 6, 'E'], [11, 6, 'E'], [12, 6, 'H'], [3, 7, 'E'], [12, 7, 'E']],
  },
};

const CAT: FaceArt = {
  colors: { K: '#2f2a35', G: '#a9b0c4', D: '#6f7690', P: '#f4a3ad', W: '#ffffff', E: '#2f2a35', Y: '#ffd84d', M: '#b8384e', V: '#8d8794' },
  rows: [
    '.KK..........KK.',
    '.KGK........KGK.',
    '.KGGK......KGGK.',
    '.KGPGKKKKKKGPGK.',
    '.KGPPGDGGDGPPGK.',
    '.KGGGGDGGDGGGGK.',
    '.KGGGGDGGDGGGGK.',
    '.KGYYGGGGGGYYGK.',
    '.KGEYGGGGGGYEGK.',
    'VKVEYGGPPGGYEVKV',
    '.KGGGKWKKWKGGGK.',
    'VKVVWWKWWKWWVVKV',
    '.KGGWWWWWWWWGGK.',
    '..KGGWWWWWWGGK..',
    '...KKGGGGGGKK...',
    '.....KKKKKK.....',
  ],
  looks: {
    happy: [[3, 7, 'E'], [4, 7, 'E'], [11, 7, 'E'], [12, 7, 'E'], [3, 8, 'G'], [4, 8, 'G'], [2, 8, 'E'], [5, 8, 'E'], [10, 8, 'E'], [11, 8, 'G'], [12, 8, 'G'], [13, 8, 'E'], [3, 9, 'G'], [4, 9, 'G'], [11, 9, 'G'], [12, 9, 'G'], [6, 10, 'K'], [9, 10, 'K'], [6, 11, 'K'], [7, 11, 'M'], [8, 11, 'M'], [9, 11, 'K'], [7, 12, 'K'], [8, 12, 'K']],
    oh: [[5, 10, 'W'], [10, 10, 'W'], [6, 11, 'K'], [9, 11, 'K'], [7, 11, 'M'], [8, 11, 'M'], [6, 12, 'K'], [9, 12, 'K'], [7, 12, 'M'], [8, 12, 'M'], [7, 13, 'K'], [8, 13, 'K'], [3, 6, 'Y'], [4, 6, 'Y'], [11, 6, 'Y'], [12, 6, 'Y']],
  },
};

/** One path per colour: equal pixels of a row become one bar. */
function paths({ rows, colors, looks }: FaceArt, look: FaceLook): [color: string, d: string][] {
  const grid = rows.map((r) => [...r]);
  for (const [x, y, k] of looks?.[look] ?? []) grid[y][x] = k;
  const out = new Map<string, string>();
  grid.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const k = row[x];
      let w = 1;
      while (row[x + w] === k) w++;
      if (k !== '.') out.set(k, `${out.get(k) ?? ''}M${x} ${y}h${w}v1h-${w}z`);
      x += w;
    }
  });
  return [...out].map(([k, d]) => [colors[k], d]);
}

/** A face component from its pixels. Everything is worked out once, so that 36 of them appear in one frame. */
export function makeFace(art: FaceArt) {
  const ready = Object.fromEntries((['plain', 'happy', 'oh'] as const).map((l) => [l, paths(art, l).map(([fill, d], i) => <path key={i} fill={fill} d={d} />)]));
  const side = art.rows.length;
  return memo(function Face({ size, look = 'plain' }: FaceProps) {
    return (
      <svg viewBox={`0 0 ${side} ${side}`} width={size ?? '100%'} height={size ?? '100%'} shapeRendering="crispEdges" aria-hidden style={{ display: 'block' }}>
        {ready[look]}
      </svg>
    );
  });
}

export const HamFace = makeFace(HAM);
export const CatFace = makeFace(CAT);
