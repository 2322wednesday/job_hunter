// The board: hamsters and cats are drawn before they are needed; `phase` only switches them on and off.
import { memo } from 'react';
import { CatFace, HamFace } from '../art';

/** hams, cats, marked = cats with red and blue · truth = hamsters with red and blue (after the question) */
export type FieldPhase = 'empty' | 'hams' | 'cats' | 'marked' | 'truth';

interface FieldProps {
  phase: FieldPhase;
  hams: number[];
  cats: number[];
  red: number;
  blue: number;
  /** cells per side */
  side?: number;
  className?: string;
}

export const Field = memo(function Field({ phase, hams, cats, red, blue, side = 6, className = '' }: FieldProps) {
  return (
    <div className={`gm-ca-field ${className}`} data-phase={phase} style={{ gridTemplateColumns: `repeat(${side}, minmax(0, 1fr))` }} aria-hidden>
      {Array.from({ length: side * side }, (_, i) => {
        const ham = hams.includes(i);
        const mark = i === red ? 'red' : i === blue ? 'blue' : undefined;
        return (
          <div key={i} className="gm-ca-cell" data-mark={mark}>
            {ham && (
              <span className="gm-ca-ham">
                <HamFace />
              </span>
            )}
            {cats.includes(i) && (
              // after the question only the two cats that found nobody stay
              <span className="gm-ca-cat" data-stay={(mark && !ham) || undefined}>
                <CatFace />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
});
