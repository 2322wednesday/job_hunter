// Parts that all games share: keys that answer on touch-down, the answer pad at the bottom, keyboard keys.
import { useEffect, useRef, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react';
import { flushSync } from 'react-dom';

interface TapProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'type'> {
  /** called on touch-down (also with several fingers), and for keyboard or screen-reader activation */
  onTap: () => void;
  /** looks of an answer: chosen, right, wrong */
  look?: 'on' | 'ok' | 'bad' | 'dim';
}

/** A button of a game. Answers count when the finger lands: waiting for `click` costs 80-150 ms. */
export function Tap({ onTap, look, className = '', disabled, children, ...rest }: TapProps) {
  return (
    <button
      {...rest}
      type="button"
      className={`gm-tap ${className}`}
      data-look={look}
      aria-disabled={disabled || undefined}
      onPointerDown={(e) => {
        if (e.button > 0) return;
        e.preventDefault(); // no focus ring that stays for the next question, no text selection
        if (!disabled) onTap();
      }}
      onClick={(e) => {
        if (e.detail === 0 && !disabled) onTap();
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
}

/** The middle of the screen: what there is to see. Centred, never scrolls. */
export function Board({ children, className = '', style }: { children?: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={`gm-board ${className}`} style={style}>
      {children}
    </div>
  );
}

/** The answers, at the bottom under the thumb. Keeps its place and size during the whole game. */
export function Pad({ children, cols = 2, className = '' }: { children?: ReactNode; cols?: number; className?: string }) {
  return (
    <div className={`gm-pad ${className}`} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {children}
    </div>
  );
}

/** Keyboard for practice on a computer: KeyboardEvent.code → action. Ignores auto-repeat. */
export function useKeys(map: Record<string, () => void>): void {
  const now = useRef(map);
  useEffect(() => {
    now.current = map;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const act = now.current[e.code];
      if (!act || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      act();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

// ---------------------------------------------------------------- pictures that stay for a short time
/** Puts a view on the screen at once and resolves with the frame that paints it: its time starts when it can be seen. */
export async function paint(show: () => void): Promise<void> {
  flushSync(show);
  await new Promise<void>((go) => requestAnimationFrame(() => go()));
}
/** Wait this much less than the picture is to stay: the next one then comes with the frame at that time, not one later. */
export const HALF_FRAME = 8;

// ---------------------------------------------------------------- numbers for reports
export const median = (xs: number[]): number | undefined => {
  if (!xs.length) return undefined;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
export const percent = (ok: number, n: number): number => (n ? Math.round((ok / n) * 100) : 0);

/** label → [ok, n] from a list of trials, in the order of `labels` whatever came first in this play */
export function tally<T>(trials: T[], label: (t: T) => string, ok: (t: T) => boolean, labels: readonly string[] = []): Record<string, [number, number]> {
  const came = new Set(trials.map(label));
  const out: Record<string, [number, number]> = Object.fromEntries(labels.filter((l) => came.has(l)).map((l) => [l, [0, 0]]));
  for (const t of trials) {
    const p = (out[label(t)] ??= [0, 0]);
    p[1]++;
    if (ok(t)) p[0]++;
  }
  return out;
}

// ---------------------------------------------------------------- chance (pass a seeded `rand` in tests)
export type Rand = () => number;
export const int = (rand: Rand, lo: number, hi: number): number => lo + Math.floor(rand() * (hi - lo + 1));
export const oneOf = <T,>(rand: Rand, xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)];
export function shuffled<T>(rand: Rand, xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/** Small fast generator with a seed (mulberry32), for tests and for puzzles that can be shown again. */
export function seeded(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
