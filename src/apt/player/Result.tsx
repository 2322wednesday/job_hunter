// The end of a set: score, time per question against the target, Hamchiz, every question with its mark, what next.
import { useLayoutEffect, useMemo, useRef } from 'react';
import type { AptRun } from '../../types/state';
import { ActionBar } from '../../components/ActionBar';
import { Icon } from '../../components/Icon';
import { dayKey, formatKoDate } from '../../lib/dates';
import { clock, koDuration } from '../../lib/platform';
import { link } from '../../lib/router';
import { useLibrary } from '../../pack/library';
import { ResultPet } from '../../petui/ResultPet';
import { persistNow, useStore } from '../../state/store';
import { clearRun } from '../run';
import { pool } from '../select';
import { josa } from '../../pet/pet';
import { explained, startRun, startSpec } from '../start';
import { leaveTo } from './leave';
import { against, againText, comparison, earlier, summarize, type Mark, type ResultRow } from './model';

/** where the list stood when a question was opened from it */
let place = { id: '', y: 0 };

export function Result({ run }: { run: AptRun }) {
  const lib = useLibrary();
  const q = useStore((s) => s.q);
  const marks = useStore((s) => s.marks);
  const results = useStore((s) => s.exams[run.examId ?? '']);
  const sum = useMemo(() => summarize(run, lib.questions), [run, lib.questions]);
  const more = useMemo(() => !!run.spec && pool(run.spec, lib, { q, marks }, dayKey()).length > 0, [run.spec, lib, q, marks]);
  const before = useMemo(() => (run.examId ? earlier(results, run.startedAt) : []), [results, run.examId, run.startedAt]);
  const since = useRef(0);
  const busy = useRef(false);
  const title = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    const back = place.id === run.id;
    since.current = back ? -Infinity : performance.now();
    window.scrollTo(0, back ? place.y : 0);
    title.current?.focus({ preventScroll: true });
  }, [run.id]);

  /** the last tap in the player must not start the next set, and two taps are one */
  const once = (f: () => void | Promise<unknown>) => () => {
    if (busy.current || performance.now() - since.current < 400) return;
    busy.current = true;
    void Promise.resolve(f()).finally(() => (busy.current = false));
  };
  const close = once(
    () =>
      new Promise<void>((done) =>
        leaveTo(run.from, () => {
          clearRun();
          void persistNow();
          done();
        }),
      ),
  );
  /** the options of this set go on; the one for the numbers may have been changed meanwhile */
  const prefs = () => ({ ...run.prefs, numbers: useStore.getState().settings.apt.numbers });
  const again = once(() => startRun({ title: againText(sum), from: run.from, qids: sum.again, prefs: { ...prefs(), ...explained(run.prefs.timer) } }));
  const another = once(() => startSpec(run.title, run.spec!, run.from, prefs()));

  const timeUp = run.prefs.timer === 'exam' && run.used >= run.limit;
  const [limit, used] = [koDuration(run.limit), koDuration(run.used)];
  const notes = [
    timeUp && `${limit}${josa(limit, '이/가')} 다 되어 자동으로 제출했어요.`,
    run.prefs.timer === 'exam' && !timeUp && `${limit} 중 ${used}${josa(used, '을/를')} 썼어요.`,
    run.paused && '중간에 앱을 벗어나 시계가 멈춘 적이 있어요.',
    sum.answered > 0 && sum.answered < sum.total && `${sum.total - sum.answered}문제는 풀지 않았어요.`,
  ].filter(Boolean) as string[];
  const hasAgain = sum.again.length > 0;

  return (
    <div className="pl">
      <header className="topbar pl-top">
        <button type="button" className="icon-btn" aria-label="닫기" onClick={close}>
          <Icon name="x" />
        </button>
        <h1 ref={title} tabIndex={-1} className="tb-title">
          {run.title}
        </h1>
      </header>
      <div className="pl-page pl-result">
        {sum.answered ? (
          <div className="pl-score">
            <p className="pixel" aria-label={`${sum.outOf}문제 중 ${sum.ok}문제 정답`}>
              {sum.ok}
              <span>/{sum.outOf}</span>
            </p>
            {sum.avg !== null && sum.target !== null && (
              <p>
                한 문제에 평균 {koDuration(sum.avg)}. {against(sum.avg, sum.target)}.
              </p>
            )}
          </div>
        ) : (
          <p className="h2 pl-none">푼 문제가 없어서 채점하지 않았어요.</p>
        )}
        {notes.length > 0 && (
          <ul className="pl-facts small muted">
            {notes.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}

        {before.length > 0 && (
          <section>
            <h2 className="section-title">지난 결과</h2>
            {sum.answered > 0 && <p className="pl-compare">{comparison(sum.ok, before[0])}</p>}
            <ul className="pl-before small">
              {before.map((r) => (
                <li key={r.at} className="spread">
                  <span className="muted">{formatKoDate(dayKey(r.at))}</span>
                  <span className="num">
                    {r.ok}/{r.n} · {koDuration(r.sec)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {sum.answered > 0 && <ResultPet xp={run.xp} events={run.events} food={run.food} good={sum.ok * 10 >= sum.outOf * 7} />}

        {hasAgain && more && (
          <button type="button" className="btn ghost block" onClick={another}>
            한 세트 더
          </button>
        )}

        {sum.types.length > 1 && (
          <section>
            <h2 className="section-title">유형별</h2>
            <ul className="pl-types">
              {sum.types.map((t) => (
                <li key={t.id}>
                  <span className="grow">{t.name}</span>
                  <span className="num">
                    {t.ok}/{t.n}
                  </span>
                  <span className="num muted small">{t.sec === null ? '–' : koDuration(t.sec)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <h2 className="section-title">문제별 시간과 해설</h2>
          <p className="small muted pl-key">
            <i aria-hidden="true" /> 세로선이 목표 시간이에요. 문제를 누르면 해설이 나와요.
          </p>
          <div className="list pl-list">
            {sum.rows.map((r, k) => (
              <Row key={r.qid} r={r} twin={run.twins?.[r.qid] ?? 0} no={k + 1} label={nameOf(lib.questions.get(r.qid))} onOpen={() => (place = { id: run.id, y: window.scrollY })} />
            ))}
          </div>
        </section>
      </div>
      <ActionBar className="pl-bar">
        {hasAgain || more ? (
          <>
            <button type="button" className="btn ghost pl-close" onClick={close}>
              닫기
            </button>
            <button type="button" className="btn" onClick={hasAgain ? again : another}>
              {hasAgain ? againText(sum) : '한 세트 더'}
            </button>
          </>
        ) : (
          <button type="button" className="btn" onClick={close}>
            닫기
          </button>
        )}
      </ActionBar>
    </div>
  );
}

const nameOf = (q: ReturnType<ReturnType<typeof useLibrary.getState>['questions']['get']>) => (q ? [q.typeInfo.name, q.sub].filter(Boolean).join(' · ') : '문제팩이 없는 문제');

const MARK: Record<Mark, string> = { ok: '맞음', bad: '틀림', dunno: '모르겠어요', open: '안 풂' };

function Row({ r, twin, no, label, onOpen }: { r: ResultRow; twin: number; no: number; label: string; onOpen: () => void }) {
  return (
    <a className="li pl-row" href={`${link('/q', r.qid)}?show=1&n=${twin}`} onClick={onOpen}>
      <span className={`pl-row-m ${r.mark}`} aria-hidden="true">
        {r.mark === 'ok' ? <Icon name="check" size={18} /> : r.mark === 'open' ? '–' : <Icon name="x" size={18} />}
      </span>
      <span className="pl-row-b">
        <span className="pl-row-t">
          <span className="pl-row-n">
            <b className="num">{no}</b> {label}
          </span>
          <span className="small muted">{MARK[r.mark]}</span>
        </span>
        <span className="pl-row-s">
          <span className={`pl-meter ${r.sec > r.target ? 'over' : ''}`} aria-hidden="true">
            <i style={{ width: `${r.bar * 100}%` }} />
          </span>
          <span className="num small" aria-label={`${koDuration(r.sec)}, 목표 ${koDuration(r.target)}`}>
            {clock(r.sec)}
          </span>
        </span>
      </span>
    </a>
  );
}
