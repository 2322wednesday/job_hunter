// The one rectangle of the game: what a friend shows and, at the same place, what there is to choose from.
import { memo } from 'react';
import { Tap } from '../kit';
import { DishPic, DISH } from './dishes';
import { FRIENDS } from './friends';
import { DAYS, type Ask, type Kind } from './questions';
import { placeName, PlacePic } from './town';

export const labelOf = (kind: Kind, x: number): string => (kind === 'day' ? `${DAYS[x]}요일` : kind === 'place' ? placeName(x) : kind === 'menu' ? DISH[x].name : `${x}번`);

/** What one day, dish or number looks like, in the list and among the options alike. */
export function Item({ kind, x, name }: { kind: Kind; x: number; name?: boolean }) {
  if (kind === 'day') return <b className="gm-pr-day">{DAYS[x]}</b>;
  if (kind === 'place') return <PlacePic place={x} />;
  if (kind === 'menu')
    return (
      <>
        <DishPic dish={x} />
        {name && <span className="gm-pr-name">{DISH[x].name}</span>}
      </>
    );
  return (
    <span className="gm-pr-bus">
      <b className="num">{x}</b>
      <i />
      <i />
    </span>
  );
}

interface SheetProps {
  ask: Ask;
  /** a friend shows the list · nothing to see · options, open or answered */
  phase: 'list' | 'blank' | 'ask' | 'done';
  who: number;
  given?: number;
  /** 연습, answered: right and wrong, and who showed what */
  solve?: boolean;
  names?: boolean;
  onTap: (x: number) => void;
}

export const Sheet = memo(function Sheet({ ask, phase, who, given, solve, names, onTap }: SheetProps) {
  const { kind } = ask;
  const asking = phase === 'ask' || phase === 'done';
  const look = (x: number) => (phase !== 'done' ? undefined : !solve ? (x === given ? 'on' : undefined) : x === ask.answer ? 'ok' : x === given ? 'bad' : 'dim');

  // the town stays where it is all the time: only the light changes
  if (kind === 'place')
    return (
      <div className="gm-pr-sheet gm-pr-town" data-phase={phase}>
        {[0, 1, 2, 3].map((q) => (
          <div key={q}>
            {[0, 1, 2, 3].map((b) => {
              const x = q * 4 + b;
              const lit = phase === 'list' && ask.lists[who].includes(x);
              return (
                <Tap key={x} className="gm-pr-place" data-lit={lit || undefined} disabled={phase !== 'ask'} look={look(x)} onTap={() => onTap(x)} aria-label={placeName(x)}>
                  <Item kind={kind} x={x} />
                  {solve && <Who ask={ask} x={x} />}
                </Tap>
              );
            })}
          </div>
        ))}
      </div>
    );

  const items = asking ? ask.options : phase === 'list' ? ask.lists[who] : [];
  return (
    <div className="gm-pr-sheet" data-kind={kind} data-phase={phase} data-n={items.length}>
      {items.map((x) =>
        asking ? (
          <Tap key={x} className="gm-pr-item" disabled={phase !== 'ask'} look={look(x)} onTap={() => onTap(x)} aria-label={labelOf(kind, x)}>
            <Item kind={kind} x={x} name={names} />
            {solve && <Who ask={ask} x={x} />}
          </Tap>
        ) : (
          <div key={x} className="gm-pr-item">
            <Item kind={kind} x={x} name={names} />
          </div>
        ),
      )}
    </div>
  );
});

/** The faces of the friends who showed this thing: three faces = the right answer (bus: none). */
function Who({ ask, x }: { ask: Ask; x: number }) {
  const here = FRIENDS.filter((_, f) => ask.lists[f].includes(x));
  if (!here.length) return null;
  return (
    <span className="gm-pr-who">
      {here.map(({ name, Face }) => (
        <Face key={name} size={19} />
      ))}
    </span>
  );
}
