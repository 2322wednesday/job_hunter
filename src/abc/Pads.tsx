// The three ways to answer. All of them fill the same area, so nothing moves between questions.
import { Icon } from '../components/Icon';
import { letterOf } from './alphabet';
import { press } from './press';
import { wanted, type Question } from './session';

/** Filled in once the question is marked: the right position and the one that was given. */
export interface Mark {
  right: number;
  given: number;
}
const tone = (mark: Mark | null, n: number): string => (!mark ? '' : n === mark.right ? 'ok' : n === mark.given ? 'bad' : 'off');

export function Choices({ q, mark, onPick }: { q: Question; mark: Mark | null; onPick: (n: number) => void }) {
  return (
    <div className="ab-choices" role="group" aria-label="보기">
      {q.choices.map((n, i) => {
        const t = tone(mark, n);
        return (
          <button key={i} type="button" className={`ab-choice num ${t}`} aria-disabled={!!mark} {...press(() => onPick(n))}>
            {wanted(q.dir, n)}
            {t === 'ok' && <Icon name="check" size={26} title="정답" />}
            {t === 'bad' && <Icon name="x" size={26} title="내가 고른 답" />}
          </button>
        );
      })}
    </div>
  );
}

export function NumberPad({ ready, onDigit, onBack, onEnter }: { ready: boolean; onDigit: (d: number) => void; onBack: () => void; onEnter: () => void }) {
  return (
    <div className="ab-numpad" role="group" aria-label="숫자판">
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
        <button key={d} type="button" className="ab-key" {...press(() => onDigit(d))}>
          {d}
        </button>
      ))}
      <button type="button" className="ab-key fn" aria-disabled={!ready} {...press(onBack)}>
        지우기
      </button>
      <button type="button" className="ab-key" {...press(() => onDigit(0))}>
        0
      </button>
      <button type="button" className={`ab-key fn ${ready ? 'go' : ''}`} aria-disabled={!ready} {...press(onEnter)}>
        확인
      </button>
    </div>
  );
}

const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

export function LetterPad({ mark, onLetter }: { mark: Mark | null; onLetter: (l: string) => void }) {
  const right = mark && letterOf(mark.right);
  const given = mark && letterOf(mark.given);
  return (
    <div className="ab-qwerty" role="group" aria-label="글자판">
      {ROWS.map((row) => (
        <div key={row} className="ab-qrow">
          {row.split('').map((l) => (
            <button key={l} type="button" className={`ab-key ${l === right ? 'ok' : l === given ? 'bad' : ''}`} {...press(() => onLetter(l))}>
              {l}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
