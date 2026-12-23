// A small drawn sign for each game: one line weight, one tint, no text.
import type { ReactNode } from 'react';
import type { GameId } from '../types';

/** 48 × 48. `.f` = filled with the line colour, `.t` = tinted */
const SIGN: Record<GameId, ReactNode> = {
  // first and third shape are the same
  nback: (
    <>
      <path className="f" d="M10 25.5 16 36H4z" />
      <circle cx="24" cy="31" r="5" />
      <path className="f" d="M38 25.5 44 36H32z" />
      <path d="M10 18c4-8 24-8 28 0M38.5 11.5V18H32" />
    </>
  ),
  // three circles, one thing in common
  promise: (
    <>
      <circle cx="24" cy="17" r="11" />
      <circle cx="17" cy="29" r="11" />
      <circle cx="31" cy="29" r="11" />
      <circle className="f" cx="24" cy="25" r="2.8" />
    </>
  ),
  cats: (
    <>
      <path className="t" d="M9 9l8 6a21 21 0 0 1 14 0l8-6v17c0 8-6.5 13-15 13S9 34 9 26z" />
      <path d="M17.5 24v2M30.5 24v2M21 31.5l3 1.5 3-1.5" />
    </>
  ),
  // two fingers up: scissors
  rps: (
    <>
      <path
        className="t"
        d="M16 41c-3-3-5-7-5-11 0-3 2-5 4.5-5L10.5 11a3.3 3.3 0 0 1 6.2-2.3L22 22.5l3.5-14A3.3 3.3 0 0 1 32 10l-3 14c4 0 8 2 8 6 0 5-2 8-5 11z"
      />
      <path d="M29 24c-4 0-6.5 2-6.5 5s2.5 4.5 5.5 4.5" />
    </>
  ),
  // one key lights up
  numbers: (
    <>
      {[7, 19.5, 32].flatMap((y) => [7, 19.5, 32].map((x) => <rect key={`${x} ${y}`} className={x === 32 && y === 19.5 ? 'f' : ''} x={x} y={y} width="9" height="9" rx="2.5" />))}
    </>
  ),
  // few on the left, many on the right
  count: (
    <>
      <path d="M24 7v34" />
      {[[13, 14], [9, 25], [15, 34]].map(([x, y]) => <circle key={`${x} ${y}`} className="f" cx={x} cy={y} r="2.2" />)}
      {[[32, 11], [40, 14], [34, 19], [41, 23], [32, 27], [39, 31], [33, 36], [41, 38]].map(([x, y]) => <circle key={`${x} ${y}`} className="f" cx={x} cy={y} r="2.2" />)}
    </>
  ),
  // a letter and a turn around it
  rotate: (
    <>
      <path d="M20 32V17h9M20 24.5h7" strokeWidth="4" />
      <path d="M38.5 14A18 18 0 1 0 42 24M39.5 6.5V14.5H31.5" />
    </>
  ),
  // a way that turns at a fence
  path: (
    <>
      <path d="M5 32h23V10M21.5 16 28 9.5l6.5 6.5" />
      <path d="M18 42 40 20" strokeWidth="4.5" />
    </>
  ),
  potion: (
    <>
      <path className="t" d="M13.5 28h21l3.5 7c1.5 3-.5 6-4 6H14c-3.5 0-5.5-3-4-6z" stroke="none" />
      <path d="M19 7h10M21 7v11L10 35c-1.5 3 .5 6 4 6h20c3.5 0 5.5-3 4-6L27 18V7M13.5 28h21" />
      <circle className="f" cx="21" cy="34" r="1.6" />
      <circle className="f" cx="27.5" cy="32" r="1.6" />
    </>
  ),
};

export function GameSign({ id, size = 48 }: { id: GameId; size?: number }) {
  return (
    <span className="gm-sign" style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        {SIGN[id]}
      </svg>
    </span>
  );
}
