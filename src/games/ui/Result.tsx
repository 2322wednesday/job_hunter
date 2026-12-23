// The result page of a game.
import { useEffect, useLayoutEffect, useState } from 'react';
import { answersIn, type Booked } from '../booking';
import type { GameInfo, GameMode, PlayReport } from '../types';
import { formatScore } from '../registry';
import { ResultPet } from '../../petui/ResultPet';
import { compareWords } from './words';

export interface Done {
  report: PlayReport;
  booked: Booked;
  /** played to the end */
  finished: boolean;
  /** where it was left */
  stopped?: string;
  /** interrupted at least once */
  paused: boolean;
}

/** The buttons come up where the thumb was still answering: taps of the first moment are not for them. */
const DEAF = 600;

export function Result({ info, mode, variant, done, onAgain, onClose }: { info: GameInfo; mode: GameMode; variant: string; done: Done; onAgain: () => void; onClose: () => void }) {
  const { report: r, booked, finished, stopped, paused } = done;
  const [awake, setAwake] = useState(false);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    window.scrollTo(0, 0); // braces: newer browsers return a promise, and an effect must not
  }, []);
  useEffect(() => {
    const id = setTimeout(() => setAwake(true), DEAF);
    return () => clearTimeout(id);
  }, []);

  const facts = [...(r.n ? [{ label: r.okLabel ?? '정답', value: `${r.ok} / ${r.n}` }] : []), ...(r.facts ?? [])];
  // the time per answer, unless the game tells it in its own way
  if (r.rt !== undefined && !facts.some((f) => /초$/.test(f.value))) facts.push({ label: '답한 시간', value: `${(r.rt / 1000).toFixed(1)}초` });

  return (
    <div className="gm-result">
      <div className="small muted">
        {info.name} · {mode === 'real' ? '실전' : variant}
        {!finished && ' · 중간까지'}
      </div>
      <h1 className="gm-score pixel">{r.n ? formatScore(info, r.score) : '점수 없음'}</h1>
      {finished && booked.record && <div className="pill m">최고 기록이에요</div>}
      {r.n ? finished && <p className="gm-compare">{compareWords(info, r.score, booked)}</p> : <p className="gm-compare">{answersIn(r) ? '점수로 셀 수 있는 답이 아직 없어요.' : '답한 문제가 없어서 기록하지 않았어요.'}</p>}
      {stopped && r.n > 0 && <p className="gm-compare">{stopped}</p>}
      {finished && mode === 'real' && paused && <p className="small muted">중간에 멈췄다가 이어서 한 기록이에요.</p>}
      <dl className="gm-facts">
        {facts.map((f) => (
          <div key={f.label}>
            <dt>{f.label}</dt>
            <dd className="num">{f.value}</dd>
          </div>
        ))}
      </dl>
      {r.advice && <p className="gm-advice">{r.advice}</p>}
      <ResultPet xp={booked.xp} events={booked.events} food={booked.food} good={(finished && booked.record) || (r.n > 0 && r.ok / r.n >= 0.8)} />
      {r.review && (
        <details className="gm-review" onToggle={(e) => setOpen(e.currentTarget.open)}>
          <summary>다시 보기</summary>
          {open && r.review}
        </details>
      )}
      <div className={`gm-result-btns ${awake ? '' : 'asleep'}`}>
        <button type="button" className="btn ghost" onClick={onClose}>
          닫기
        </button>
        <button type="button" className="btn" onClick={onAgain}>
          한 번 더
        </button>
      </div>
    </div>
  );
}
