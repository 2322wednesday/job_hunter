// The pictures of 도형 회전하기: letters drawn as thick lines of our own (no font, so they are the same everywhere) and
// block figures. All of them fit into a circle of radius 58 around 0, so they can be turned in a square of 120.
import type { ReactNode } from 'react';
import { shuffled, type Rand } from '../kit';
import { cellsOf } from './blocks';
import type { Look, Op } from './looks';

/** a letter of LETTERS or the bit mask of a block figure */
export type Fig = string | number;

const line = (d: string) => <path d={d} fill="none" stroke="currentColor" strokeWidth="16" strokeLinejoin="miter" />;
const LETTERS: Record<string, ReactNode> = {
  F: line('M-18 46V-36H30M-18 2H20'),
  G: line('M17 -33.3A32 39.4 0 1 0 31.8 4H4'),
  J: line('M20 -44V14A20 22 0 0 1 -20 14V6'),
  L: line('M-20 -44V36H30'),
  P: line('M-20 46V-36H4A22 21 0 0 1 4 6H-20'),
  R: line('M-20 46V-36H4A20 19 0 0 1 4 2H-20M2 2L28 46'),
  Q: line('M-4 -40A27 34 0 1 0 -4 28A27 34 0 1 0 -4 -40M0 2L36 42'),
};

/** All letters come once before one comes again, never the same twice in a row. */
export function letterFigures(rand: Rand = Math.random): () => string {
  let bag: string[] = [];
  let last = '';
  return () => {
    if (!bag.length) {
      bag = shuffled(rand, Object.keys(LETTERS));
      if (bag[0] === last) bag.push(bag.shift()!);
    }
    return (last = bag.shift()!);
  };
}

const CELL = 20;
function Blocks({ mask }: { mask: number }) {
  const cells = cellsOf(mask);
  const mid = (xs: number[]) => (Math.min(...xs) + Math.max(...xs) + 1) / 2;
  const [y, x] = [mid(cells.map((c) => c[0])), mid(cells.map((c) => c[1]))];
  const at = ([r, c]: [number, number]) => `M${(c - x) * CELL} ${(r - y) * CELL}h${CELL}v${CELL}h-${CELL}z`;
  return (
    <>
      <path d={cells.map(at).join('')} fill="currentColor" stroke="currentColor" strokeWidth="1" />
      <path d={cells.map(at).join('')} fill="none" className="gm-ro-seam" strokeWidth="1.6" />
    </>
  );
}

export const figureName = (fig: Fig): string => (typeof fig === 'string' ? fig : '블록');

/** A figure as it lies: mirrored first, then turned clockwise. */
export function Figure({ fig, look, size, label }: { fig: Fig; look: Look; size?: number; label?: string }) {
  return (
    <svg viewBox="-60 -60 120 120" width={size} height={size} role="img" aria-label={label ?? figureName(fig)}>
      <g transform={`rotate(${look.k * 45})${look.m ? ' scale(-1 1)' : ''}`}>{typeof fig === 'string' ? LETTERS[fig] : <Blocks mask={fig} />}</g>
    </svg>
  );
}

// ---------------------------------------------------------------- the four operations
export const OP_NAME: Record<Op, string> = { L: '왼쪽 45°', R: '오른쪽 45°', H: '좌우 뒤집기', V: '위아래 뒤집기' };

const TURN = (
  <>
    <path d="M5 23A12.5 12.5 0 0 1 28 18.6" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" />
    <path d="M33 15.6L30.6 27.4L21.6 19.8z" fill="currentColor" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
  </>
);
const FLIP = (
  <>
    <path d="M17 3V31" stroke="currentColor" strokeWidth="2.4" strokeDasharray="4 3.4" />
    <path d="M12.6 8.5V25.5H3z" fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M21.4 8.5V25.5H31z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
  </>
);
/** Curved arrow for turning, a mirror line with the figure on both sides for flipping. */
export function OpIcon({ op, size = 30 }: { op: Op; size?: number }) {
  return (
    <svg viewBox="0 0 34 34" width={size} height={size} role="img" aria-label={OP_NAME[op]}>
      {op === 'R' ? TURN : op === 'L' ? <g transform="matrix(-1 0 0 1 34 0)">{TURN}</g> : op === 'H' ? FLIP : <g transform="rotate(90 17 17)">{FLIP}</g>}
    </svg>
  );
}
