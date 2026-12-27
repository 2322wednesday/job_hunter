// One question as the learner sees it: question sentence, shared passage, body, choices.
import { memo, useId, useState, useSyncExternalStore, type CSSProperties } from 'react';
import type { AssetInfo, Choice } from '../types/question';
import { SAMPLE_ID, useLibrary, type LibQuestion } from '../pack/library';
import { richPlain } from '../lib/rich';
import { Blocks, PackId, PackImage, Zoom } from './Blocks';
import { Chart } from './Chart';
import { Icon } from './Icon';
import { QuickWay } from './QuickWay';
import { Rich } from './Rich';

export const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧'];

/** Rough width of a text in digits (Hangul counts double). */
const width = (s: string) => [...s].reduce((n, c) => n + (c > '\u10ff' ? 2 : /[MWmw%]/.test(c) ? 1.5 : 1), 0);

/** Width of the longest choice in em, rather too much than too little: three columns only where it fits in one line. */
const longest = (choices: Choice[]): number =>
  Math.max(...choices.map((c) => ('t' in c ? [...richPlain(c.t)].reduce((n, x) => n + (x > '\u10ff' || /[MWmw%]/.test(x) ? 0.92 : /[.,: ]/.test(x) ? 0.3 : 0.62), 0) : 0)));

/** Short answers and small figures sit in 2-3 columns like in print, so a table above them stays in view. */
export function choiceColumns(choices: Choice[], assets: Record<string, AssetInfo> = {}): 1 | 2 | 3 {
  if (choices.some((c) => 'chart' in c)) return 1;
  if (choices.some((c) => 'img' in c)) return choices.some((c) => 'img' in c && (assets[c.img]?.w ?? 0) > 240) ? 1 : 2;
  const w = Math.max(...choices.map((c) => ('t' in c ? (c.t.includes('\n') ? 99 : width(richPlain(c.t))) : 0)));
  return w <= 6 ? 3 : w <= 13 ? 2 : 1;
}

/** Our own remark about a slip of the book. */
const Remark = ({ text, title }: { text: string; title: string }) => (
  <div className="remark">
    <Icon name="info" size={16} title={title} />
    <span>
      <Rich text={text} />
    </span>
  </div>
);

export const QuestionBody = memo(function QuestionBody({ q }: { q: LibQuestion }) {
  return (
    <PackId.Provider value={q.pack}>
      <div className="q-stem">
        <Rich text={q.stem} />
      </div>
      {q.fix && <Remark text={q.fix} title="바로잡기" />}
      {q.shared && <Blocks blocks={q.shared} />}
      {q.body && <Blocks blocks={q.body} />}
    </PackId.Provider>
  );
});

export interface ChoicesProps {
  q: LibQuestion;
  /** picked choice, 1-based; 0 = none */
  pick: number;
  /** absent = read only */
  onPick?: (n: number) => void;
  /** choices crossed out by the learner */
  struck?: readonly number[];
  /** present = tapping a choice crosses it out instead of picking it */
  onStrike?: (n: number) => void;
  /** show which one is right */
  reveal?: boolean;
}

export function Choices({ q, pick, onPick, struck = [], onStrike, reveal }: ChoicesProps) {
  const cols = choiceColumns(q.choices, useLibrary((s) => s.packs.find((p) => p.pack.id === q.pack)?.pack.assets));
  const [large, setLarge] = useState(false);
  // the words for a chart hold its values, which can be hard to read in the print
  const pics = q.choices.flatMap((c, i) => ('img' in c ? [{ id: c.img, alt: c.alt, label: CIRCLED[i], caption: c.alt.includes('그래프') ? c.alt : undefined }] : []));
  return (
    <PackId.Provider value={q.pack}>
      <div className={`choices c${cols}`} style={cols === 3 ? ({ '--w': longest(q.choices).toFixed(2) } as CSSProperties) : undefined} role={onStrike ? 'group' : 'radiogroup'} aria-label={onStrike ? '지울 선택지' : '선택지'}>
        {q.choices.map((c, i) => {
          const n = i + 1;
          const right = reveal && n === q.answer;
          const wrong = reveal && n === pick && !right;
          const cls = ['choice', n === pick && !reveal && 'sel', right && 'right', wrong && 'wrong', struck.includes(n) && 'struck'].filter(Boolean).join(' ');
          return (
            <button
              key={n}
              type="button"
              className={cls}
              role={onStrike ? undefined : 'radio'}
              aria-checked={onStrike ? undefined : n === pick}
              aria-pressed={onStrike ? struck.includes(n) : undefined}
              disabled={reveal || (!onPick && !onStrike)}
              onClick={() => (onStrike ? onStrike(n) : onPick?.(n))}
            >
              <span className="choice-n">{CIRCLED[i]}</span>
              {'chart' in c ? (
                <span className="choice-t" role="img" aria-label={c.alt}>
                  <Chart b={c.chart} still />
                </span>
              ) : (
                <span className="choice-t">{'img' in c ? <PackImage id={c.img} alt={c.alt} /> : <Rich text={c.t} />}</span>
              )}
              {(right || wrong) && (
                <span className="choice-mark">
                  <Icon name={right ? 'check' : 'x'} size={16} title={right ? '정답' : '내 답'} />
                </span>
              )}
            </button>
          );
        })}
      </div>
      {pics.length > 1 && (
        <div className="qb-tools">
          <button type="button" onClick={() => setLarge(true)}>
            <Icon name="zoom" size={16} /> 선택지 크게 보기
          </button>
        </div>
      )}
      {large && <Zoom pics={pics} onClose={() => setLarge(false)} />}
    </PackId.Provider>
  );
}

/** Whoever opens the solution of the book below a quick one finds it open with the next question, too, until the app is
 *  closed. */
let bookOpen = false;
const watching = new Set<() => void>();
function showBook(open: boolean) {
  bookOpen = open;
  for (const f of watching) f();
}
const useBookOpen = () =>
  useSyncExternalStore(
    (f) => {
      watching.add(f);
      return () => void watching.delete(f);
    },
    () => bookOpen,
  );

/** The solution: the quick way first, where there is one, then the book's explanation and its tips. */
export const Solution = memo(function Solution({ q }: { q: LibQuestion }) {
  const open = useBookOpen();
  const id = useId();
  const name = q.pack === SAMPLE_ID ? '기본 풀이' : '교재 풀이';
  return (
    <PackId.Provider value={q.pack}>
      <div className="sol">
        {q.quick && (
          <>
            <QuickWay quick={q.quick} />
            <button type="button" className="sol-more" aria-expanded={open} aria-controls={id} onClick={() => showBook(!open)}>
              <Icon name="book" size={18} />
              <span className="grow">{name}</span>
              <span className="sol-more-do">{open ? '접기' : '펼치기'}</span>
              <Icon name="down" size={18} />
            </button>
          </>
        )}
        {(open || !q.quick) && (
          <div className="sol-book" id={id}>
            <Blocks blocks={q.sol} />
            {q.tip && q.tip.length > 0 && (
              <div className="sol-tip">
                <div className="sol-tip-h">
                  <Icon name={q.quick ? 'book' : 'bolt'} size={16} /> {!q.quick ? '빠른 풀이' : q.pack === SAMPLE_ID ? '풀이 팁' : '교재 팁'}
                </div>
                <Blocks blocks={q.tip} />
              </div>
            )}
          </div>
        )}
        {q.note && <Remark text={q.note} title="참고" />}
      </div>
    </PackId.Provider>
  );
});
