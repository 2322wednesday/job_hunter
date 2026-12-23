// 기록 on #/abc: the letters that need work in each direction, and the best 60-second runs.
import { dayKey } from '../lib/dates';
import { useStore } from '../state/store';
import { bestKey, BY_TEXT, DIR_TEXT } from './prefs';
import { DIRS, isSlow, itemKey, weakest } from './stats';
import { LETTERS } from './alphabet';

const date = (t: number): string => {
  const [, m, d] = dayKey(t).split('-').map(Number);
  return `${m}월 ${d}일`;
};

export function Records() {
  const stats = useStore((s) => s.abc.letters);
  const best = useStore((s) => s.abc.best);
  const runs = (['a2n', 'n2a', 'mix'] as const).flatMap((dir) => (['choice', 'type'] as const).map((by) => ({ dir, by, b: best[bestKey({ dir, by })] }))).filter((r) => r.b);
  const practised = DIRS.filter((dir) => LETTERS.some((letter) => stats[itemKey({ dir, letter })]));
  return (
    <>
      {practised.length > 0 && (
        <section>
          <h2 className="section-title">약한 글자</h2>
          <ul className="list ab-rows">
            {DIRS.map((dir) => {
              const weak = weakest(stats, dir);
              return (
                <li key={dir} className="ab-weak">
                  <span className="small muted">{DIR_TEXT[dir]}</span>
                  {weak.length ? (
                    <span className="ab-weak-list num">
                      {weak.map(({ letter, st }) => (
                        <span key={letter}>
                          <b>{letter}</b>
                          <span className="tiny muted">{isSlow(st) ? `${(st.ms / 1000).toFixed(1)}초` : `${st.n}번 중 ${st.n - st.ok}번 틀림`}</span>
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span className="small">{practised.includes(dir) ? '지금은 없어요' : '아직 안 해 봤어요'}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {runs.length > 0 && (
        <section>
          <h2 className="section-title">60초 최고 기록</h2>
          <ul className="list ab-rows">
            {runs.map(({ dir, by, b }) => (
              <li key={dir + by} className="li">
                <span className="grow">
                  {DIR_TEXT[dir]} · {BY_TEXT[by]}
                </span>
                <span className="tiny faint">{date(b.at)}</span>
                <b className="num">{b.ok}개</b>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
