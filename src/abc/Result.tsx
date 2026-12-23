// The end of a session: how many, how fast, and exactly which letters to look at again.
import { useEffect, useRef, type MouseEvent } from 'react';
import { ActionBar } from '../components/ActionBar';
import { Icon } from '../components/Icon';
import { ResultPet } from '../petui/ResultPet';
import { sfx } from '../lib/sfx';
import { explain, numOf } from './alphabet';
import type { AbcBooking } from './booking';
import { BY_TEXT, countsForBest, DIR_TEXT, type AbcConfig } from './prefs';
import { summarize, type Answer } from './session';
import { itemKey } from './stats';

/** a tap this soon after the result opened was meant for the last question, whose keys lay where the buttons are now */
const READY_MS = 500;

const sec = (ms: number): string => `${(ms / 1000).toFixed(1)}초`;

/** The line about the best result: only for a complete run over the whole alphabet. */
function bestLine(cfg: AbcConfig, b: AbcBooking, full: boolean): string | null {
  if (cfg.len !== 60) return null;
  if (!full) return '중간에 멈춰서 최고 기록에는 넣지 않았어요.';
  if (!countsForBest(cfg)) return '최고 기록은 범위를 전체로 할 때만 남아요.';
  if (b.newBest) return b.prevBest ? `최고 기록이에요. 이전에는 ${b.prevBest}개였어요.` : '첫 기록이에요.';
  return b.prevBest ? `최고 기록은 ${b.prevBest}개예요.` : null;
}

export function Result({ cfg, answers, booked, full, onAgain, onClose }: { cfg: AbcConfig; answers: Answer[]; booked: AbcBooking; full: boolean; onAgain: () => void; onClose: () => void }) {
  const r = summarize(answers);
  const head = useRef<HTMLHeadingElement>(null);
  const best = bestLine(cfg, booked, full);
  const mixed = cfg.dir === 'mix';
  const openedAt = useRef(Infinity);
  useEffect(() => {
    openedAt.current = performance.now();
    window.scrollTo(0, 0);
    head.current?.focus({ preventScroll: true });
    sfx.complete();
  }, []);
  return (
    <div className="ab-result" onClickCapture={(e: MouseEvent) => performance.now() - openedAt.current < READY_MS && e.stopPropagation()}>
      <div className="ab-result-in stack">
        <div className="ab-score">
          <p className="small muted">
            {DIR_TEXT[cfg.dir]} · {BY_TEXT[cfg.by]}
            {full ? '' : ' · 여기까지'}
          </p>
          <h1 className="title" ref={head} tabIndex={-1}>
            {!r.n ? '이번에는 답한 문제가 없어요' : cfg.len === 60 && full ? `60초에 ${r.ok}개 맞았어요` : `${r.n}문제 중 ${r.ok}개 맞았어요`}
          </h1>
          <p className="muted num">
            {[cfg.len === 60 && full && r.n > r.ok && `틀린 답 ${r.n - r.ok}개`, r.ok > 0 && `맞힌 글자는 평균 ${sec(r.ms)}`].filter(Boolean).join(' · ')}
          </p>
          {r.n > 0 && best && (
            <p className={`ab-best ${booked.newBest ? 'new' : ''}`}>
              {booked.newBest && <Icon name="trophy" size={20} />}
              {best}
            </p>
          )}
        </div>

        {r.n > 0 && <ResultPet xp={booked.xp} events={booked.events} food={booked.food} good={booked.newBest || r.ok / r.n >= 0.9} />}

        {r.wrong.length > 0 && (
          <section>
            <h2 className="section-title">다시 볼 글자</h2>
            <ul className="list ab-rows">
              {r.wrong.map((w) => (
                <li key={itemKey(w)} className="li">
                  <span className="num grow">{explain(w.letter)}</span>
                  {mixed && <span className="tiny faint">{DIR_TEXT[w.dir]}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}
        {r.slow.length > 0 && (
          <section>
            <h2 className="section-title">맞혔지만 오래 걸린 글자</h2>
            <ul className="list ab-rows">
              {r.slow.map((w) => (
                <li key={itemKey(w)} className="li">
                  <span className="num grow">{explain(w.letter)}</span>
                  <span className="small muted num" aria-label={`${w.letter} ${numOf(w.letter)}, ${sec(w.ms)}`}>
                    {sec(w.ms)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <ActionBar>
        <button type="button" className="btn ghost" onClick={onClose}>
          닫기
        </button>
        <button type="button" className="btn" onClick={onAgain}>
          다시 하기
        </button>
      </ActionBar>
    </div>
  );
}
