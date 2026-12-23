// The three hands. The outline alone tells them apart: a low fist, a tall V, a wide open palm.
import type { Hand } from './rounds';

const LINE = '#4a2b1a';
const SKIN = '#ffe0a8';

/** a thick rounded stroke: a finger or the palm */
type Limb = [d: string, width: number];
interface Drawing {
  /** melted into one outline */
  limbs: Limb[];
  /** gaps between folded fingers */
  gaps?: string;
  /** the thumb, laid over the fist */
  thumb?: Limb;
}

const DRAW: Record<Hand, Drawing> = {
  scissors: {
    limbs: [
      ['M42 60 28 16', 16],
      ['M58 60 74 17', 16],
      ['M41 66H59V74H41Z', 34],
    ],
    thumb: ['M29 74 55 69', 12],
  },
  rock: {
    limbs: [
      ['M26 38V56', 17],
      ['M42 34V56', 17],
      ['M58 34V56', 17],
      ['M74 38V56', 17],
      ['M35 58H65V68H35Z', 35],
    ],
    gaps: 'M34 36V50M50 33V50M66 36V50',
    thumb: ['M23 70 57 65', 14],
  },
  paper: {
    limbs: [
      ['M31 58 17 31', 13],
      ['M41 52 35 15', 13],
      ['M53 52 55 14', 13],
      ['M63 58 74 25', 13],
      ['M60 74 86 56', 13.5],
      ['M41 64H55V76H41Z', 32],
    ],
  },
};

const Limbs = ({ of, edge }: { of: Limb[]; edge: number }) => (
  <>
    {[LINE, SKIN].map((color, i) => (
      <g key={color} stroke={color} fill={color}>
        {of.map(([d, w]) => (
          <path key={d} d={d} strokeWidth={i ? w : w + 2 * edge} />
        ))}
      </g>
    ))}
  </>
);

/** Without `size` it fills its box. With `label` it is read out as a picture. */
export function HandPic({ hand, size, label }: { hand: Hand; size?: number; label?: string }) {
  const { limbs, gaps, thumb } = DRAW[hand];
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role={label ? 'img' : undefined} aria-label={label} aria-hidden={!label || undefined} strokeLinecap="round" strokeLinejoin="round">
      <Limbs of={limbs} edge={5} />
      {gaps && <path d={gaps} stroke={LINE} strokeWidth={4} fill="none" />}
      {thumb && <Limbs of={[thumb]} edge={4} />}
    </svg>
  );
}
