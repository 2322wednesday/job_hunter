// The rule of round 2 and small pads for the guide and the review.
import type { Task } from './task';

/** two taps on one spot · a jump over a dot */
const ICON = {
  twice: (
    <>
      <circle cx="7.5" cy="8" r="5.5" />
      <circle cx="20.5" cy="8" r="5.5" />
    </>
  ),
  skip: (
    <>
      <circle cx="13" cy="13" r="2.5" />
      <path d="M3 12C5 1 19 1 22 10" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M17 9.5 22.5 12 26 6.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </>
  ),
};
const WORD = { twice: '두 번', skip: '건너뛰기' };

/** Two pills: what to tap twice, what to leave out. Without digits while the signal is awaited. */
export function Rule({ task, kinds, small }: { task?: Pick<Task, 'twice' | 'skip'>; kinds?: readonly ('twice' | 'skip')[]; small?: boolean }) {
  const show = kinds ?? (['twice', 'skip'] as const).filter((k) => task?.[k].length);
  return (
    <div className={`gm-nu-rule ${small ? 'small' : ''}`}>
      {show.map((k) => (
        <div key={k} className={`gm-nu-pill ${k}`} data-wait={!task || undefined}>
          <span>
            <svg viewBox="0 0 28 16" fill="currentColor" aria-hidden>
              {ICON[k]}
            </svg>
            {WORD[k]}
          </span>
          <b className="num">{task?.[k].join(' ')}</b>
        </div>
      ))}
    </div>
  );
}

export function MiniPad({ pad, lit, bad, good }: { pad: readonly number[]; lit?: number; bad?: number; good?: number }) {
  return (
    <div className="gm-nu-mini num">
      {pad.map((d) => (
        <span key={d} data-look={d === bad ? 'bad' : d === good ? 'ok' : d === lit ? 'lit' : undefined}>
          {d}
          {(d === bad || d === good) && <i>{d === bad ? '✕' : '○'}</i>}
        </span>
      ))}
    </div>
  );
}
