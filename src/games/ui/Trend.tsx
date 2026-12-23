// 실전 results over time: one line, the best one marked, a touch shows the numbers of a play.
import { useState, type PointerEvent } from 'react';
import type { GameResult } from '../../types/state';
import type { GameInfo } from '../types';
import { formatScore } from '../registry';
import { axis, shortDate, TREND, trendWords } from './words';

export function Trend({ info, results }: { info: GameInfo; results: GameResult[] }) {
  const list = results.slice(-TREND);
  const [picked, setPicked] = useState<number>();
  const { lo, hi } = axis(info.unit, list.map((r) => r.score));
  const x = (i: number) => (list.length > 1 ? (i / (list.length - 1)) * 100 : 50);
  const y = (score: number) => 100 - ((score - lo) / (hi - lo)) * 100;
  // the first play that reached it
  const best = list.reduce((a, r, i) => (r.score > list[a].score ? i : a), 0);
  // an older play may have been better still
  const name = results.some((r) => r.score > list[best].score) ? '최근 최고' : '최고';
  const i = picked !== undefined && picked < list.length ? picked : list.length - 1;
  const r = list[i];

  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const at = Math.round(((e.clientX - box.left) / box.width) * (list.length - 1));
    setPicked(Math.max(0, Math.min(list.length - 1, at)));
  };

  return (
    <figure className="gm-trend">
      <div className="gm-trend-now small" aria-hidden>
        <b className="num">{formatScore(info, r.score)}</b> {shortDate(r.at)}
        {i === best && ` · ${name}`}
        {r.paused && ' · 중간에 멈췄어요'}
      </div>
      <div className="gm-trend-plot" aria-hidden>
        <span className="gm-trend-y hi num">{formatScore(info, hi)}</span>
        <span className="gm-trend-y lo num">{formatScore(info, lo)}</span>
        <div className="gm-trend-in" onPointerDown={pick} onPointerMove={pick}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <polyline points={list.map((p, k) => `${x(k)},${y(p.score)}`).join(' ')} />
          </svg>
          {list.map((p, k) => (
            <i key={p.at} className={`${k === best ? 'best' : ''} ${k === i ? 'on' : ''}`} style={{ left: `${x(k)}%`, top: `${y(p.score)}%` }} />
          ))}
          <em style={{ left: `clamp(16px, ${x(best)}%, calc(100% - ${name.length * 6}px))`, top: `${y(list[best].score)}%` }}>{name}</em>
        </div>
      </div>
      <div className="gm-trend-x tiny faint" aria-hidden>
        <span>{shortDate(list[0].at)}</span>
        <span>{shortDate(list.at(-1)!.at)}</span>
      </div>
      <figcaption className="small muted">{trendWords(info, results)}</figcaption>
      <ol className="sr-only">
        {list.map((p) => (
          <li key={p.at}>
            {shortDate(p.at)} {formatScore(info, p.score)}
          </li>
        ))}
      </ol>
    </figure>
  );
}
