// The picture of the field: cells, fences, the travellers (little hamsters: circle, square, triangle) and their burrows
// (the same shape, hollow) in a ring around it. Used for playing, for the guide and small in the result.
import type { ReactNode } from 'react';
import { CELLS, SIZE, trace, type Fence, type Pair } from './field';

const C = 60;
const RING = 38;
const FULL = SIZE * C + 2 * RING;

export const WHO = ['동그라미', '네모', '세모'] as const;

const SHAPE: ((r: number) => ReactNode)[] = [
  (r) => <circle r={r} />,
  (r) => <rect x={-r * 0.92} y={-r * 0.92} width={r * 1.84} height={r * 1.84} rx={r * 0.24} />,
  (r) => <path d={`M0 ${-r * 1.02}L${r * 1.08} ${r * 0.86}H${-r * 1.08}z`} strokeLinejoin="round" />,
];
/** ears and face sit where the shape has room for them */
const EARS = [
  [10, -10],
  [9.5, -12],
  [9.5, -3],
];
const FACE = [3, 2.5, 6];

function Hamster({ who }: { who: number }) {
  const [ex, ey] = EARS[who];
  return (
    <g className={`gm-pa-c${who}`}>
      <g className="gm-pa-body">
        <circle cx={-ex} cy={ey} r="4.6" />
        <circle cx={ex} cy={ey} r="4.6" />
        <g strokeWidth="3">{SHAPE[who](13.5)}</g>
      </g>
      <g transform={`translate(0 ${FACE[who]})`}>
        <ellipse rx="8.6" ry="6.4" className="gm-pa-fur" />
        <circle cx="-3.8" cy="-1.4" r="1.7" className="gm-pa-eye" />
        <circle cx="3.8" cy="-1.4" r="1.7" className="gm-pa-eye" />
        <path d="M-2 2.2L0 4L2 2.2" className="gm-pa-mouth" />
      </g>
    </g>
  );
}

const Burrow = ({ who }: { who: number }) => (
  <g className={`gm-pa-c${who} gm-pa-hole`} strokeWidth="5">
    {SHAPE[who](12)}
  </g>
);

/** middle of a port in the ring, and the direction into the field */
function port(p: number): { x: number; y: number; dx: number; dy: number } {
  const along = RING + (p % SIZE) * C + C / 2;
  const near = RING / 2;
  const far = FULL - RING / 2;
  return [
    { x: along, y: near, dx: 0, dy: 1 },
    { x: far, y: along, dx: -1, dy: 0 },
    { x: along, y: far, dx: 0, dy: -1 },
    { x: near, y: along, dx: 1, dy: 0 },
  ][Math.floor(p / SIZE)];
}
const mid = (cell: number) => [RING + (cell % SIZE) * C + C / 2, RING + Math.floor(cell / SIZE) * C + C / 2];

/** Beside the middle line, so that ways through the same cells are all seen. A fence reflects this distance too: whoever
 *  comes from the left of `/` turns left of it, so two that share a fence never seem to drive through it. */
const LANE = [5, 0, 9.5];

function Way({ who, from, fences }: { who: number; from: number; fences: readonly Fence[] }) {
  const { cells, exit } = trace(fences, from);
  const edge = RING / 2 + 1;
  const a = port(from);
  const b = port(exit);
  let lane = LANE[who];
  let across = a.dx !== 0;
  const points = [[a.x + a.dx * edge + (across ? 0 : lane), a.y + a.dy * edge + (across ? lane : 0)]];
  for (const cell of cells) {
    const f = fences[cell];
    if (!f) continue;
    const [x, y] = mid(cell);
    // where the line meets the diagonal
    const out = f === 1 ? -lane : lane;
    points.push(across ? [x + out, y + lane] : [x + lane, y + out]);
    lane = out;
    across = !across;
  }
  points.push([b.x + b.dx * edge + (across ? 0 : lane), b.y + b.dy * edge + (across ? lane : 0)]);
  return <polyline className={`gm-pa-way gm-pa-c${who}`} points={points.map((p) => p.join(',')).join(' ')} />;
}

interface Props {
  pairs: readonly Pair[];
  fences: readonly Fence[];
  /** draw where everybody drives */
  ways?: boolean;
  /** cells to point out */
  marked?: ReadonlySet<number>;
  /** what lifting the finger now would do to a cell: 0 takes the fence away */
  ghost?: { cell: number; fence: Fence };
  size?: number;
  label?: string;
}

const Bar = ({ cell, fence, className = '' }: { cell: number; fence: Fence; className?: string }) => {
  const [x, y] = mid(cell);
  const s = C * 0.35;
  return <path className={`gm-pa-fence ${className}`} d={fence === 1 ? `M${x - s} ${y + s}L${x + s} ${y - s}` : `M${x - s} ${y - s}L${x + s} ${y + s}`} />;
};

export function FieldPic({ pairs, fences, ways, marked, ghost, size, label = '울타리를 놓는 밭' }: Props) {
  const grid = Array.from({ length: SIZE - 1 }, (_, i) => RING + (i + 1) * C);
  const wrong = ways ? pairs.map(([from, to]) => [trace(fences, from).exit, to]).filter(([exit, to]) => exit !== to) : [];
  return (
    <svg className="gm-pa-pic" viewBox={`0 0 ${FULL} ${FULL}`} width={size} height={size} role="img" aria-label={label}>
      <rect className="gm-pa-ground" x={RING} y={RING} width={SIZE * C} height={SIZE * C} rx="8" />
      {Array.from({ length: CELLS }, (_, i) => i)
        .filter((i) => marked?.has(i) || ghost?.cell === i)
        .map((i) => (
          <rect key={i} className="gm-pa-marked" x={mid(i)[0] - C / 2 + 1} y={mid(i)[1] - C / 2 + 1} width={C - 2} height={C - 2} rx="6" />
        ))}
      <path className="gm-pa-grid" d={grid.map((g) => `M${g} ${RING}V${FULL - RING}M${RING} ${g}H${FULL - RING}`).join('')} />
      {fences.map((f, i) => !!f && <Bar key={i} cell={i} fence={f} className={ghost?.cell === i ? 'going' : marked?.has(i) ? 'new' : ''} />)}
      {ghost && !!ghost.fence && <Bar cell={ghost.cell} fence={ghost.fence} className="ghost" />}
      {ways && pairs.map(([from], who) => <Way key={who} who={who} from={from} fences={fences} />)}
      {pairs.map(([from, to], who) => {
        const a = port(from);
        const b = port(to);
        const e = RING / 2;
        return (
          <g key={who}>
            {/* an arrow into the field, a gate out of it */}
            <path
              className={`gm-pa-c${who} gm-pa-arrow`}
              d={`M${a.x + a.dx * (e + 9)} ${a.y + a.dy * (e + 9)}L${a.x + a.dx * e - a.dy * 9} ${a.y + a.dy * e - a.dx * 9}L${a.x + a.dx * e + a.dy * 9} ${a.y + a.dy * e + a.dx * 9}z`}
            />
            <path className={`gm-pa-c${who} gm-pa-gate`} d={`M${b.x + b.dx * e - b.dy * 13} ${b.y + b.dy * e - b.dx * 13}L${b.x + b.dx * e + b.dy * 13} ${b.y + b.dy * e + b.dx * 13}`} />
            <g transform={`translate(${a.x} ${a.y})`}>
              <Hamster who={who} />
            </g>
            <g transform={`translate(${b.x} ${b.y})`}>
              <Burrow who={who} />
            </g>
          </g>
        );
      })}
      {wrong.map(([exit]) => {
        const p = port(exit);
        return (
          <g key={exit} className="gm-pa-no" transform={`translate(${p.x + p.dx * 22} ${p.y + p.dy * 22})`}>
            <circle r="10" />
            <path d="M-4 -4L4 4M4 -4L-4 4" />
          </g>
        );
      })}
    </svg>
  );
}

/** A fence alone in its cell, for the keys. */
export const FenceIcon = ({ fence, size = 40 }: { fence: 1 | 2; size?: number }) => (
  <svg viewBox="0 0 60 60" width={size} height={size} aria-hidden>
    <rect x="3" y="3" width="54" height="54" rx="9" fill="none" stroke="currentColor" strokeWidth="2.5" opacity="0.35" />
    <path className="gm-pa-fence" style={{ stroke: 'currentColor' }} d={fence === 1 ? 'M12 48L48 12' : 'M12 12L48 48'} />
  </svg>
);
