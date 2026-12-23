// The four ingredients of Hamchiz's kitchen and the two bottles. Drawn for this app: flat, told apart by outline alone.
import type { ReactNode } from 'react';
import type { Potion } from './mixes';

const petals = Array.from({ length: 10 }, (_, i) => <ellipse key={i} cx="50" cy="20" rx="10" ry="17" transform={`rotate(${i * 36} 50 50)`} />);
const leaf = 'M50 50C30 46 20 34 24 22c3-9 15-11 21-3l5 7 5-7c6-8 18-6 21 3 4 12-6 24-26 28z';

/** `.x` = inner lines that disappear when the card is dark */
const THINGS: { name: string; d: ReactNode }[] = [
  {
    name: '도토리',
    d: (
      <>
        <path fill="#7a4a21" d="M46 8h8v14h-8z" />
        <path fill="#c9853c" d="M20 46h60c0 26-14 40-30 48-16-8-30-22-30-48z" />
        <path className="x" fill="#e0a55f" d="M31 53h9c0 12 3 19 8 27-11-6-17-14-17-27z" />
        <path fill="#8d5a2b" d="M12 46c0-18 16-28 38-28s38 10 38 28c0 4-2 6-6 6H18c-4 0-6-2-6-6z" />
        <path className="x line" stroke="#6b401b" d="M20 39h60M35 22l-6 28M50 19v31M65 22l6 28" />
      </>
    ),
  },
  {
    name: '클로버',
    d: (
      <>
        <path className="line stalk" stroke="#2f7d3b" d="M50 48c2 18 0 32-10 45" />
        {[0, 120, 240].map((r) => (
          <path key={r} fill="#43a047" d={leaf} transform={`rotate(${r} 50 50)`} />
        ))}
        {[0, 120, 240].map((r) => (
          <path key={r} className="x line" stroke="#a5dba0" d="M50 44v-11" transform={`rotate(${r} 50 50)`} />
        ))}
      </>
    ),
  },
  {
    name: '당근',
    d: (
      <>
        <path fill="#4d9a3f" d="M50 36C38 32 28 22 30 8c10 2 15 8 17 14C46 14 48 8 53 4c6 6 7 12 5 19 4-6 9-9 17-10-1 13-11 21-25 23z" />
        <path fill="#f08a2c" d="M28 42c2-8 12-12 22-12s20 4 22 12c3 14-10 42-22 54C38 84 25 56 28 42z" />
        <path className="x line" stroke="#c9660f" d="M31 50h15M55 62h12M39 74h11" />
      </>
    ),
  },
  {
    name: '해바라기',
    d: (
      <>
        <g fill="#f4b71e">{petals}</g>
        <circle cx="50" cy="50" r="21" fill="#6d4322" />
        <path className="x line" stroke="#a8713d" d="M42 42l16 16M58 42L42 58M50 38v24M38 50h24" />
      </>
    ),
  },
];

export function Thing({ i, on }: { i: number; on: boolean }) {
  return (
    <svg className="gm-po-thing" data-on={on || undefined} viewBox="0 0 100 100" role="img" aria-label={on ? THINGS[i].name : `${THINGS[i].name} 꺼짐`}>
      {THINGS[i].d}
    </svg>
  );
}

/** The four cards small, for lists and the guide. */
export function Mini({ mix, size = 44 }: { mix: number; size?: number }) {
  return (
    <span className="gm-po-mini" style={{ width: size, height: size }}>
      {[0, 1, 2, 3].map((i) => (
        <i key={i} data-on={!!(mix & (1 << i)) || undefined}>
          <Thing i={i} on={!!(mix & (1 << i))} />
        </i>
      ))}
    </span>
  );
}

export const POTION: Record<Potion, string> = { blue: '파란약', red: '빨간약' };

/** Blue: a round flask. Red: a pointed one. */
export function Bottle({ p, size }: { p: Potion; size: number }) {
  const blue = p === 'blue';
  return (
    <svg className="gm-po-bottle" data-p={p} viewBox="0 0 64 64" width={size} height={size} role="img" aria-label={POTION[p]}>
      <rect x="25" y="3" width="14" height="9" rx="2.5" fill="#a9713a" />
      <path className="glass" d={blue ? 'M26 11h12v10.5a20 20 0 1 1-12 0z' : 'M26 11h12v13l19 30a4.5 4.5 0 0 1-4 7H11a4.5 4.5 0 0 1-4-7l19-30z'} />
      <path className="juice" d={blue ? 'M16.4 34h31.2A16 16 0 1 1 16.4 34z' : 'M22.6 36h18.8l12 19.6a1 1 0 0 1-.8 1.5H11.4a1 1 0 0 1-.8-1.5z'} />
      {blue ? <circle className="shine" cx="25.5" cy="42" r="3.5" /> : <path className="shine" d="M25 41h5l-6 11h-5.5z" />}
    </svg>
  );
}

/** Results in the order they came: round = blue, pointed = red. */
export function Pips({ of }: { of: Potion[] }) {
  return (
    <span className="gm-po-pips" role="img" aria-label={of.map((p) => POTION[p]).join(', ')}>
      {of.map((p, i) => (
        <svg key={i} data-p={p} viewBox="0 0 16 16" width="16" height="16" aria-hidden>
          {p === 'blue' ? <circle cx="8" cy="8" r="6.5" /> : <path d="M8 1.5 15 14H1z" />}
        </svg>
      ))}
    </span>
  );
}
