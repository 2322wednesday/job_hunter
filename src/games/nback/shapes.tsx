// Five sets of three shapes, from easy to name to hard to name. One colour: only the outline tells them apart.
import type { ReactNode } from 'react';
const poly = (...pts: string[]) => pts.map((p, i) => <polygon key={i} points={p} />);

interface Shape {
  /** what to call it in the head */
  name: string;
  d: ReactNode;
}

export const SETS: Shape[][] = [
  [
    { name: '세모', d: poly('50,10 92,86 8,86') },
    { name: '동그라미', d: <circle cx="50" cy="50" r="41" /> },
    { name: '네모', d: poly('13,13 87,13 87,87 13,87') },
  ],
  [
    { name: '사다리', d: poly('30,20 70,20 94,82 6,82') },
    { name: '모래시계', d: poly('14,8 86,8 56,50 86,92 14,92 44,50') },
    { name: '육각', d: poly('27,10 73,10 96,50 73,90 27,90 4,50') },
  ],
  [
    { name: '마름모', d: poly('50,4 84,50 50,96 16,50') },
    { name: '나비', d: poly('6,18 50,42 94,18 94,82 50,58 6,82') },
    { name: '별', d: poly('50,5 61,37 95,38 68,59 78,92 50,72 22,92 32,59 5,38 39,37') },
  ],
  [
    { name: '대각', d: poly('8,8 52,8 52,52 8,52', '52,52 92,52 92,92 52,92') },
    { name: '이빨', d: poly('6,14 48,14 27,88', '52,14 94,14 73,88') },
    { name: '계단', d: poly('10,90 10,64 36,64 36,38 62,38 62,12 90,12 90,90') },
  ],
  [
    { name: '나무', d: poly('50,6 78,46 22,46', '50,40 92,92 8,92') },
    { name: '바람개비', d: poly('50,50 14,14 50,8', '50,50 86,14 92,50', '50,50 86,86 50,92', '50,50 14,86 8,50') },
    { name: '창살', d: poly('20,8 32,50 20,92 8,50', '50,8 62,50 50,92 38,50', '80,8 92,50 80,92 68,50') },
  ],
];

/** so many sets at the start have shapes with everyday names */
export const EASY_SETS = 3;

export function ShapePic({ set, i, size }: { set: number; i: number; size?: number }) {
  const s = SETS[set][i];
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={s.name} fill="currentColor">
      {s.d}
    </svg>
  );
}
