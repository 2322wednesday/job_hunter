// Own results of one game: 실전 over time, 연습 line by line, strengths and weaknesses. Nothing is drawn for what is missing.
import { useState } from 'react';
import type { DayKey, GameResult } from '../../types/state';
import type { GameInfo } from '../types';
import { formatScore } from '../registry';
import { ago, bestPlays, PART_PLAYS, partsOf, partWords, weakest, when } from './words';
import { Trend } from './Trend';

const FEW = 5;
const MORE = 15;

export function Records({ info, results, day }: { info: GameInfo; results: GameResult[]; day: DayKey }) {
  const real = results.filter((r) => r.mode === 'real');
  const practice = results.filter((r) => r.mode === 'practice').reverse();
  const [shown, setShown] = useState(FEW);
  if (!results.length) return null;

  const best = bestPlays(results);

  return (
    <>
      <Parts results={results} />
      {real.length > 0 && (
        <section>
          <h2 className="section-title">실전 기록</h2>
          {real.length > 1 ? (
            <Trend info={info} results={real} />
          ) : (
            <p className="gm-once">
              <b className="num">{formatScore(info, real[0].score)}</b> <span className="small muted">{when(real[0].at, day)} 처음 했어요</span>
            </p>
          )}
        </section>
      )}
      {practice.length > 0 && (
        <section>
          <h2 className="section-title">연습 기록</h2>
          <ul className="gm-plays">
            {practice.slice(0, shown).map((r) => (
              <li key={r.at}>
                <b className="num">{formatScore(info, r.score)}</b>
                <span className="small muted grow">
                  {r.variant}
                  {best.has(r) && <span className="gm-best">최고</span>}
                </span>
                <span className="small faint num">{ago(r.at, day)}</span>
              </li>
            ))}
          </ul>
          {practice.length > shown && (
            <button type="button" className="btn text block" onClick={() => setShown((n) => n + MORE)}>
              지난 연습 더 보기
            </button>
          )}
        </section>
      )}
    </>
  );
}

function Parts({ results }: { results: GameResult[] }) {
  const parts = partsOf(results);
  if (!parts.length) return null;
  const weak = weakest(parts);
  const say = partWords(parts);
  const plays = Math.min(PART_PLAYS, results.filter((r) => r.parts).length);
  return (
    <section>
      <h2 className="section-title">잘하는 곳, 약한 곳</h2>
      {say && <p className="gm-say">{say}</p>}
      <ul className="gm-parts">
        {parts.map((p) => (
          <li key={p.label} className={p === weak || p.label === weak?.label ? 'weak' : ''}>
            <span>{p.label}</span>
            <span className="num">{Math.round(p.rate * 100)}%</span>
            <div className="gm-part-bar" aria-hidden>
              <i style={{ width: `${p.rate * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="tiny faint">{plays > 1 ? `최근 ${plays}판을 모은 정답 비율이에요.` : '한 판의 정답 비율이에요.'}</p>
    </section>
  );
}
