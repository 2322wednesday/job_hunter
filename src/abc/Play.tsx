// One practice session on the screen: question, answer, feedback, clock. What is asked comes from session.ts, what is
// written from booking.ts; this file only connects them with time and fingers.
import { useCallback, useEffect, useReducer, useRef, useState, type PointerEvent } from 'react';
import { persistNow, useStore } from '../state/store';
import { Stopwatch } from '../lib/stopwatch';
import { sfx } from '../lib/sfx';
import { Icon } from '../components/Icon';
import { ProgressBar, toast } from '../components/ui';
import { explain, letterOf, numOf } from './alphabet';
import { bookAbc, bookLetter, newBooking, type AbcBooking } from './booking';
import { Choices, LetterPad, NumberPad, type Mark } from './Pads';
import { bestKey, countsForBest, type AbcConfig } from './prefs';
import { AbcSession, shown, wanted, type Answer } from './session';
import { readKey, typeDigit } from './typed';

const RIGHT_MS = 250;
const WRONG_MS = 1600;
/** a tap this soon after a wrong answer still belongs to the answer */
const SKIP_AFTER_MS = 500;
/** nobody answers a question this soon: the tap was meant for the screen before (double tap, 누르면 다음) */
const READY_MS = 300;
/** "시간이 다 됐어요" stands still for a moment, so that the last tap does not hit a button of the result */
const OVER_MS = 900;
const SPRINT_SEC = 60;

const letters = () => useStore.getState().abc.letters;
const hidden = () => document.visibilityState === 'hidden';

type Phase = 'ask' | 'right' | 'wrong' | 'over';

/** Everything that changes during a session. Written by events and timers only, never while rendering. */
function newGame(cfg: AbcConfig) {
  return {
    session: new AbcSession(cfg, letters()),
    booked: newBooking(),
    /** the whole session, and the question on screen */
    all: new Stopwatch(),
    one: new Stopwatch(),
    phase: 'ask' as Phase,
    typed: '',
    last: null as Answer | null,
    markedAt: 0,
    /** when the question came on screen */
    shownAt: performance.now(),
    paused: false,
  };
}

export function Play({ cfg, onDone, onLeave }: { cfg: AbcConfig; onDone: (answers: Answer[], booked: AbcBooking, full: boolean) => void; onLeave: () => void }) {
  const [g] = useState(() => newGame(cfg));
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const sprint = cfg.len === 60;

  const later = useCallback((fn: () => void, ms: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(fn, ms);
  }, []);

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    g.all.pause();
    g.one.pause();
  }, [g]);

  /** Books the end of the session. `full` = it was not left early. */
  const finish = useCallback(
    (full: boolean) => {
      stop();
      const used = sprint ? Math.min(SPRINT_SEC, g.all.seconds) : g.all.seconds;
      if (bookAbc(g.booked, used, full && countsForBest(cfg) ? bestKey(cfg) : undefined)) void persistNow();
    },
    [g, cfg, sprint, stop],
  );

  const next = useCallback(() => {
    clearTimeout(timer.current);
    if (g.session.complete) {
      finish(true);
      onDone(g.session.answers, g.booked, true);
      return;
    }
    g.session.next(letters());
    g.phase = 'ask';
    g.typed = '';
    g.last = null;
    g.one.reset();
    g.shownAt = performance.now();
    if (!hidden()) g.one.start();
    redraw();
  }, [g, finish, onDone]);

  const timeUp = useCallback(() => {
    if (g.phase === 'over') return;
    finish(true);
    g.phase = 'over';
    redraw();
    later(() => onDone(g.session.answers, g.booked, true), OVER_MS);
  }, [g, finish, later, onDone]);

  const tooSoon = useCallback(() => !g.typed && performance.now() - g.shownAt < READY_MS, [g]);

  const answer = useCallback(
    (given: number) => {
      if (g.phase !== 'ask' || g.paused || tooSoon()) return;
      if (sprint && g.all.seconds >= SPRINT_SEC) return timeUp();
      g.one.pause();
      const a = g.session.answer(given, g.one.seconds * 1000);
      bookLetter(g.booked, a, g.all.seconds);
      void persistNow();
      g.last = a;
      g.phase = a.ok ? 'right' : 'wrong';
      g.markedAt = performance.now();
      if (a.ok) sfx.correct();
      else sfx.wrong();
      redraw();
      later(next, a.ok ? RIGHT_MS : WRONG_MS);
    },
    [g, sprint, tooSoon, timeUp, later, next],
  );

  const digit = useCallback(
    (d: number) => {
      if (g.phase !== 'ask' || g.paused || tooSoon()) return;
      const t = typeDigit(g.typed, d);
      g.typed = t.text;
      redraw();
      if (t.done) answer(Number(t.text));
    },
    [g, tooSoon, answer],
  );
  const enter = useCallback(() => {
    if (g.typed) answer(Number(g.typed));
  }, [g, answer]);
  const back = useCallback(() => {
    if (g.phase !== 'ask' || g.paused) return;
    g.typed = '';
    redraw();
  }, [g]);
  const skip = useCallback(() => {
    if (g.phase === 'wrong' && !g.paused && performance.now() - g.markedAt > SKIP_AFTER_MS) next();
  }, [g, next]);

  const resume = useCallback(() => {
    if (!g.paused) return;
    g.paused = false;
    g.shownAt = performance.now();
    g.all.start();
    if (g.phase === 'ask') g.one.start();
    else next();
    redraw();
  }, [g, next]);

  const close = () => {
    // time is up already: the result is on its way
    if (g.phase === 'over') return;
    finish(false);
    if (g.booked.n) onDone(g.session.answers, g.booked, false);
    else onLeave();
  };

  // clocks, background, leaving by the browser's back button
  useEffect(() => {
    const onVisible = () => {
      if (g.phase === 'over') return;
      if (hidden()) {
        g.all.pause();
        g.one.pause();
        if (sprint) {
          clearTimeout(timer.current);
          g.paused = true;
          redraw();
        }
      } else if (!g.paused) {
        g.all.start();
        if (g.phase === 'ask') g.one.start();
      }
    };
    if (!hidden()) {
      g.all.start();
      g.one.start();
    } else onVisible();
    document.addEventListener('visibilitychange', onVisible);
    const tick = sprint
      ? setInterval(() => {
          if (g.paused || g.phase === 'over') return;
          if (g.all.seconds >= SPRINT_SEC) timeUp();
          else redraw();
        }, 200)
      : undefined;
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(tick);
      const open = g.booked.n > 0 && !g.booked.done;
      finish(false);
      if (open) toast(`${g.booked.n}문제까지 기록했어요.`);
    };
  }, [g, sprint, timeUp, finish]);

  // a real keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || g.paused) return;
      const k = readKey(e);
      const onButton = e.target instanceof HTMLButtonElement;
      if (g.phase === 'wrong') {
        if (k?.k === 'enter' || e.code === 'Space') {
          e.preventDefault();
          skip();
        }
        return;
      }
      if (!k || cfg.by !== 'type') return;
      if (g.session.question.dir === 'n2a') {
        if (k.k === 'letter') answer(numOf(k.l));
        return;
      }
      if (k.k === 'digit') digit(k.d);
      else if (k.k === 'back') back();
      else if (k.k === 'enter' && g.typed && !(onButton && (e.target as HTMLElement).closest('.ab-top'))) {
        e.preventDefault();
        enter();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [g, cfg.by, answer, digit, enter, back, skip]);

  const q = g.session.question;
  const n = g.session.answers.length;
  const left = Math.max(0, SPRINT_SEC - g.all.seconds);
  const mark: Mark | null = g.last && { right: q.n, given: g.last.given };
  const no = Math.min(g.session.total, n + (g.phase === 'ask' ? 1 : 0));

  return (
    <div className="ab-play" onPointerDown={(e: PointerEvent) => !(e.target as Element).closest('.ab-top') && skip()}>
      <div className="ab-top">
        <button type="button" className="icon-btn" aria-label={n ? '여기까지 하고 결과 보기' : '닫기'} onClick={close}>
          <Icon name="x" />
        </button>
        <div className="grow">
          <ProgressBar value={sprint ? left : n} max={sprint ? SPRINT_SEC : g.session.total} label={sprint ? '남은 시간' : '진행'} />
        </div>
        <div className={`ab-count num ${sprint && left <= 10 ? 'late' : ''}`}>
          {sprint ? (
            <>
              <Icon name="clock" size={18} />
              {Math.ceil(left)}초
            </>
          ) : (
            `${no} / ${g.session.total}`
          )}
        </div>
      </div>

      {g.paused ? (
        <div className="ab-pause">
          <div className="title">잠깐 멈췄어요</div>
          <p className="muted">남은 시간 {Math.ceil(left)}초</p>
          <button type="button" className="btn" onClick={resume}>
            이어서 하기
          </button>
        </div>
      ) : (
        <>
          <div className="ab-ask">
            <div aria-live="polite" aria-atomic="true" className="ab-q">
              <div className="ab-cap">{q.dir === 'a2n' ? '몇 번째 글자예요?' : '이 자리의 글자는 뭐예요?'}</div>
              <div className="ab-big num">{shown(q)}</div>
            </div>
            <div className="ab-slot" role="status">
              {g.phase === 'over' ? (
                <div className="ab-over">시간이 다 됐어요</div>
              ) : mark && g.last?.ok ? (
                <div className="ab-right num">
                  <Icon name="check" size={34} title="정답" />
                  {wanted(q.dir, q.n)}
                </div>
              ) : mark ? (
                <>
                  <div className="ab-formula num">{explain(q.letter)}</div>
                  <div className="ab-mine num">
                    내 답 {q.dir === 'a2n' ? mark.given : `${letterOf(mark.given)} (${mark.given})`} · 누르면 다음
                  </div>
                </>
              ) : cfg.by === 'type' ? (
                <div className={`ab-typed num ${g.typed ? '' : 'none'}`}>{g.typed || (q.dir === 'a2n' ? '숫자' : '글자')}</div>
              ) : null}
            </div>
          </div>
          <div className="ab-in">
            {cfg.by === 'choice' ? (
              <Choices q={q} mark={mark} onPick={answer} />
            ) : q.dir === 'a2n' ? (
              <NumberPad ready={!!g.typed && g.phase === 'ask'} onDigit={digit} onBack={back} onEnter={enter} />
            ) : (
              <LetterPad mark={mark} onLetter={(l) => answer(numOf(l))} />
            )}
          </div>
        </>
      )}
    </div>
  );
}
