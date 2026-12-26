// The question player: one question at a time, with the solution straight after the answer ('now') or like the test ('end').
// state.run changes only through apt/run.ts; what lives here is what may be lost: the choice not confirmed yet,
// crossed-out choices, the sheets of the 연습장.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { AptRun } from '../../types/state';
import { ActionBar } from '../../components/ActionBar';
import { Icon } from '../../components/Icon';
import { Choices, QuestionBody, Solution } from '../../components/QuestionView';
import { EmptyState, ProgressBar, Seg, Sheet, toast } from '../../components/ui';
import { koDuration, prefersReducedMotion, useStudyDay } from '../../lib/platform';
import { sfx, unlockAudio } from '../../lib/sfx';
import { useLibrary } from '../../pack/library';
import { twinKeys } from '../../pack/twins';
import { keepAwake } from '../../lib/wakelock';
import { persistNow, useStore } from '../../state/store';
import { asked } from '../numbers';
import { answeredCount, answerNow, clearRun, finishRun, goTo, replaceLostNumbers, setPick, swapNumbers, targetSec, unmarkable } from '../run';
import { CalcPad } from './CalcPad';
import { emptyCalc } from './calc';
import { clockText, noticeFor, paceText, type RunClock } from './clock';
import { leaveTo } from './leave';
import { isAnswered, isBooked, nextOpen, openIds, revealBy } from './model';
import { Pad, type InkSheet } from './Pad';
import { hasScan, MarkButton, MarkRow, NoteText, QuestionActions, QuestionSheets, SheetHead, Source, TwinChip, Verdict, type QSheet } from './parts';
import { useRunClock } from './useRunClock';

/** a second tap this soon after the screen changed was meant for the button before */
const SAME_TAP = 350;
/** without a touch for this long nobody is reading: the phone may lock itself */
const IDLE = 5 * 60_000;

type Open = QSheet | 'more' | 'map' | 'submit' | 'leave' | 'twin' | null;
type Panel = 'pad' | 'calc' | null;

const secondsOf = (run: AptRun, qid: string, clock: RunClock) => (run.answers[qid]?.sec ?? 0) + (isBooked(run.answers[qid]) ? 0 : clock.live);

/** The only part that changes with every second. */
function Time({ clock, qid }: { clock: RunClock; qid: string }) {
  const timer = useStore((s) => s.run?.prefs.timer);
  const target = targetSec(qid);
  const text = useSyncExternalStore(clock.subscribe, () => {
    const { run } = useStore.getState();
    if (!run) return '';
    return timer === 'exam' ? clockText(run.limit - run.used - clock.live, true) : clockText(secondsOf(run, qid, clock));
  });
  const over = useSyncExternalStore(clock.subscribe, () => {
    const { run } = useStore.getState();
    return !!run && timer === 'pace' && paceText(secondsOf(run, qid, clock), target).over;
  });
  const [m, s] = text.split(':').map(Number);
  const sec = m * 60 + s;
  if (timer === 'exam')
    return (
      <span className={`pl-time num ${sec <= 60 ? 'over' : ''}`} role="timer" aria-label={`남은 시간 ${koDuration(sec)}`}>
        <b>{text}</b>
        <small>남음</small>
      </span>
    );
  return (
    <span className={`pl-time num ${over ? 'over' : ''}`} role="timer" aria-label={`이 문제 ${koDuration(sec)}, 목표 ${koDuration(target)}`}>
      <b>{text}</b>
      <small>{paceText(sec, target).text}</small>
    </span>
  );
}

export function Player({ run }: { run: AptRun }) {
  const questions = useLibrary((s) => s.questions);
  const twins = useLibrary((s) => s.twins);
  const known = { has: (id: string) => !!asked(run, id, { questions, twins }) };
  const today = useStudyDay();
  const clock = useRunClock(run.id);
  const end = run.prefs.feedback === 'end';
  const exam = run.prefs.timer === 'exam';
  const total = run.qids.length;
  const i = Math.min(run.i, total - 1);
  const qid = run.qids[i];
  const q = asked(run, qid, { questions, twins });
  /** the question with these numbers: what is chosen, crossed out and written belongs to them */
  const key = `${qid}/${run.twins?.[qid] ?? 0}`;
  const answer = run.answers[qid];
  const booked = isBooked(answer);
  const record = useStore((s) => s.q[qid]);
  const textSize = useStore((s) => s.settings.textSize);

  /** 'now' mode: picked, not confirmed */
  const [draft, setDraft] = useState({ key, pick: 0 });
  const picked = end || booked ? (answer?.pick ?? 0) : draft.key === key ? draft.pick : 0;
  const [struck, setStruck] = useState<Record<string, number[]>>({});
  const [striking, setStriking] = useState(false);
  const [open, setOpen] = useState<Open>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [big, setBig] = useState(false);
  const [calc, setCalc] = useState(emptyCalc);
  const [inks] = useState(() => new Map<string, InkSheet>());

  const root = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const verdict = useRef<HTMLHeadingElement>(null);
  /** when the buttons last changed their meaning */
  const changedAt = useRef(0);
  /** the last choice that was tapped */
  const tapped = useRef({ key: '', at: 0 });
  const shown = useRef(i);
  const fresh = useRef(false);
  const leaving = useRef(false);
  const close = useCallback(() => setOpen(null), []);

  const tooSoon = () => performance.now() - changedAt.current < SAME_TAP;
  /** for buttons that lie where another one was a moment ago */
  const settled = (f: () => void) => () => {
    if (!tooSoon()) f();
  };

  useEffect(replaceLostNumbers, [questions, twins]);

  // ---------------------------------------------------------------- clock
  useEffect(() => clock.time(q && !booked ? qid : null), [clock, qid, q, booked]);

  const handIn = useCallback(() => {
    clock.flush();
    finishRun();
    void persistNow();
  }, [clock]);

  /** what a set with solutions would lose when the time runs out: the choice that is picked but not confirmed */
  const pending = useRef<{ qid: string; pick: number } | null>(null);
  pending.current = !end && q && !booked && picked ? { qid, pick: picked } : null;

  useEffect(() => {
    if (!exam) return;
    let over = false;
    const left = () => {
      const r = useStore.getState().run;
      return r && r.id === run.id && !r.done ? r.limit - r.used - clock.live : null;
    };
    let before = left() ?? 0;
    const check = () => {
      const now = left();
      if (now === null || over) return;
      const notice = noticeFor(before, now, run.limit);
      before = now;
      if (notice) toast(`${notice / 60}분 남았어요.`, 4000);
      if (now > 0) return;
      over = true;
      clock.flush();
      if (pending.current) answerNow(pending.current.qid, pending.current.pick);
      handIn();
      toast('시간이 다 되어 제출했어요.', 4000);
    };
    return clock.subscribe(check);
  }, [clock, exam, run.id, run.limit, handIn]);

  // the screen stays on while a question is being read
  const reading = !!q && !booked;
  useEffect(() => {
    if (!reading) return;
    let release: (() => void) | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sleep = () => {
      release?.();
      release = null;
    };
    const touched = () => {
      release ??= keepAwake();
      clearTimeout(timer);
      timer = setTimeout(sleep, IDLE);
    };
    touched();
    window.addEventListener('pointerdown', touched);
    window.addEventListener('scroll', touched, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', touched);
      window.removeEventListener('scroll', touched);
      clearTimeout(timer);
      sleep();
    };
  }, [reading]);

  // ---------------------------------------------------------------- moving on
  useLayoutEffect(() => {
    changedAt.current = performance.now();
    window.scrollTo(0, 0);
    if (shown.current === i) return;
    shown.current = i;
    setStriking(false);
    heading.current?.focus({ preventScroll: true });
  }, [i]);

  // a sheet or a panel that comes or goes puts other buttons under the finger
  useLayoutEffect(() => {
    changedAt.current = performance.now();
  }, [open, panel]);

  // the verdict comes into view from below; the choices stay as long as there is room
  useLayoutEffect(() => {
    if (!booked || !fresh.current) return;
    fresh.current = false;
    changedAt.current = performance.now();
    const h = verdict.current;
    const el = root.current;
    if (!h || !el) return;
    h.focus({ preventScroll: true });
    const box = (s: string) => el.querySelector(s)?.getBoundingClientRect();
    const by = revealBy(
      { top: box('.pl-top')?.bottom ?? 0, bottom: box('.actionbar')?.top ?? innerHeight },
      box('.choices')?.top ?? 0,
      { top: h.getBoundingClientRect().top, bottom: (box('.pl-verdict')?.bottom ?? 0) + 24 },
    );
    if (by > 0) window.scrollBy({ top: by, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [booked]);

  const move = (to: number) => {
    clock.flush();
    goTo(to);
    void persistNow();
  };

  const confirm = (pick: number) => {
    if (tooSoon() || booked || !q) return;
    clock.flush();
    fresh.current = true;
    const ok = answerNow(qid, pick);
    void persistNow();
    if (ok) sfx.correct();
    else sfx.wrong();
  };

  const next = nextOpen(run, known);
  const goOn = () => {
    if (tooSoon()) return;
    if (next === null) handIn();
    else move(next);
  };

  /** two quick taps on a choice are one: the second must not take the first back */
  const twice = (n: number) => {
    const before = tapped.current;
    tapped.current = { key: `${key}/${n}`, at: performance.now() };
    return before.key === tapped.current.key && tapped.current.at - before.at < SAME_TAP;
  };
  const choose = (n: number) => {
    const to = n === picked ? 0 : n;
    if (!end) return setDraft({ key, pick: to });
    setPick(qid, to || null);
    void persistNow();
  };

  const pickChoice = (n: number) => {
    if (!twice(n)) choose(n);
  };

  const strike = (n: number) => {
    if (twice(n)) return;
    const have = struck[key] ?? [];
    setStruck({ ...struck, [key]: have.includes(n) ? have.filter((x) => x !== n) : [...have, n] });
    if (n === picked && !have.includes(n)) choose(n); // takes the pick back
  };

  /** to the numbers of the book, or away from them */
  const canSwap = !!q && !booked && !run.examId && twinKeys(twins, qid).length > 0;
  const swap = settled(() => {
    clock.flush();
    swapNumbers(qid);
    void persistNow();
    close();
    // the chip that opened the sheet is gone with the changed numbers
    requestAnimationFrame(() => document.activeElement === document.body && heading.current?.focus({ preventScroll: true }));
    toast(q?.twin ? '책에 있는 숫자로 바꿨어요.' : '숫자와 정답을 바꿨어요.');
  });

  // ---------------------------------------------------------------- leaving
  const n = answeredCount(run);
  const openLeft = openIds(run, known);
  const lost = unmarkable(run);
  const leave = () => {
    if (leaving.current) return;
    leaving.current = true;
    clock.flush();
    const r = useStore.getState().run;
    // opened by mistake and closed again: nothing to come back to
    const untouched = !!r && !answeredCount(r) && r.used < 20;
    leaveTo(run.from, () => {
      if (untouched && useStore.getState().run?.id === run.id) clearRun();
      void persistNow();
    });
  };
  const askLeave = () => {
    clock.flush();
    const used = useStore.getState().run?.used ?? 0;
    if (!n && used < 20) leave();
    else setOpen('leave');
  };

  const ink = (): InkSheet => {
    const have = inks.get(key);
    if (have) return have;
    const sheet: InkSheet = { ops: [] };
    inks.set(key, sheet);
    return sheet;
  };
  const withCalc = q?.area.exam === 'SKCT';
  const shownPanel: Panel = !q || booked || (panel === 'calc' && !withCalc) ? null : panel;
  const toggle = (p: Panel) => setPanel(panel === p ? null : p);

  return (
    <div ref={root} className={`pl ${shownPanel ? `paneled ${shownPanel} ${big && shownPanel === 'pad' ? 'big' : ''}` : ''}`} onClickCapture={unlockOnce}>
      <header className="topbar pl-top">
        <button type="button" className="icon-btn" aria-label="그만 풀기" onClick={askLeave}>
          <Icon name="x" />
        </button>
        <div className="pl-prog">
          <span className="pl-count num" aria-label={`${total}문제 중 ${i + 1}번째`}>
            {i + 1}
            <span>/{total}</span>
          </span>
          <ProgressBar thin value={n} max={total} label="푼 문제" />
        </div>
        {run.prefs.timer !== 'off' && q && <Time clock={clock} qid={qid} />}
        {withCalc && !booked && (
          <button type="button" className={`icon-btn ${shownPanel === 'calc' ? 'on' : ''}`} aria-label="계산기" aria-pressed={shownPanel === 'calc'} onClick={() => toggle('calc')}>
            <Icon name="calc" />
          </button>
        )}
        {q && !booked && (
          <button type="button" className={`icon-btn ${shownPanel === 'pad' ? 'on' : ''}`} aria-label="연습장" aria-pressed={shownPanel === 'pad'} onClick={() => toggle('pad')}>
            <Icon name="pen" />
          </button>
        )}
        <button type="button" className="icon-btn" aria-label="더 보기" onClick={() => setOpen('more')}>
          <Icon name="gear" />
        </button>
      </header>

      <div className="pl-page">
        <h1 ref={heading} tabIndex={-1} className="sr-only">
          {i + 1}번째 문제
        </h1>
        {q ? (
          <>
            <div className="spread pl-head">
              <span className="pl-from">
                <Source q={q} />
                {q.twin && <TwinChip onClick={() => setOpen('twin')} />}
              </span>
              <MarkButton qid={qid} />
            </div>
            <div className="q" key={key}>
              <QuestionBody q={q} />
              <Choices q={q} pick={picked} onPick={booked ? undefined : pickChoice} struck={struck[key]} onStrike={striking && !booked ? strike : undefined} reveal={booked} />
            </div>
            {!booked && (
              <button type="button" className={`pl-strike ${striking ? 'on' : ''}`} aria-pressed={striking} onClick={() => setStriking(!striking)}>
                <Icon name="strike" size={18} />
                {striking ? '다 지웠어요' : '아닌 선택지 지우기'}
              </button>
            )}
            {booked && (
              <section className="pl-after" aria-label="해설">
                <Verdict headRef={verdict} q={q} pick={answer?.pick ?? 0} sec={answer?.sec ?? 0} record={record} today={today} />
                <div className="q">
                  <Solution q={q} />
                </div>
                <NoteText qid={qid} onEdit={() => setOpen('note')} />
                <QuestionActions q={q} revealed onOpen={setOpen} />
              </section>
            )}
          </>
        ) : (
          <EmptyState icon="book" title={questions.has(qid) ? '이 숫자가 휴대폰에 없어요' : '이 문제의 문제팩이 없어요'}>
            <p>{questions.has(qid) ? '숫자 바꾼 문제를' : '문제팩을'} 다시 받으면 이어서 풀 수 있어요. 지금은 건너뛰어도 돼요.</p>
            <a className="btn text" href="#/packs">
              문제팩 보기
            </a>
          </EmptyState>
        )}
      </div>

      {shownPanel === 'pad' && <Pad key={key} sheet={ink()} big={big} onBig={setBig} onClose={() => setPanel(null)} />}
      {shownPanel === 'calc' && <CalcPad calc={calc} onCalc={setCalc} onClose={() => setPanel(null)} />}

      {!shownPanel && (
        <ActionBar className="pl-bar">
          {end ? (
            <>
              <button type="button" className="btn ghost pl-step" aria-label="이전 문제" disabled={i === 0} onClick={settled(() => move(i - 1))}>
                <Icon name="back" />
              </button>
              <button type="button" className="btn ghost pl-map-btn" aria-label={`문제 번호 보기, ${total}문제 중 ${n}문제 답함`} onClick={settled(() => setOpen('map'))}>
                <Icon name="grid" />
                <span className="num">
                  {n}/{total}
                </span>
              </button>
              {i < total - 1 ? (
                <button type="button" className="btn" onClick={settled(() => move(i + 1))}>
                  다음
                </button>
              ) : (
                <button type="button" className="btn" onClick={settled(() => setOpen('submit'))}>
                  제출
                </button>
              )}
            </>
          ) : booked || !q ? (
            <button type="button" className="btn" onClick={goOn}>
              {next === null ? '결과 보기' : q ? '다음' : '건너뛰기'}
            </button>
          ) : (
            <>
              <button type="button" className="btn text pl-dunno" onClick={() => confirm(0)}>
                모르겠어요
              </button>
              <button type="button" className="btn" disabled={!picked} onClick={() => confirm(picked)}>
                확인
              </button>
            </>
          )}
        </ActionBar>
      )}

      {q && <QuestionSheets q={q} open={open} revealed={booked} onClose={close} />}

      <Sheet open={open === 'more'} onClose={close} label="더 보기">
        <div className="stack">
          <SheetHead>보기와 도구</SheetHead>
          <Seg
            label="글자 크기"
            value={textSize}
            options={[
              { value: 's', label: '작은 글자' },
              { value: 'm', label: '보통' },
              { value: 'l', label: '큰 글자' },
            ]}
            onChange={(v) => {
              useStore.getState().setSettings({ textSize: v });
              void persistNow();
            }}
          />
          {q && (
            <div className="list pl-list">
              {hasScan(q, booked) && (
                <button type="button" className="li" onClick={() => setOpen('scan')}>
                  <Icon name="search" />
                  <span className="grow">
                    원본 문제 보기
                    <span className="small muted pl-sub">표나 식이 이상해 보일 때</span>
                  </span>
                </button>
              )}
              {canSwap && (
                <button type="button" className="li" onClick={swap}>
                  <Icon name="refresh" />
                  <span className="grow">
                    {q.twin ? '책에 있는 숫자로 풀기' : '숫자 바꿔서 풀기'}
                    <span className="small muted pl-sub">{q.twin ? '지금은 숫자를 바꾼 문제예요' : '정답도 바뀌고, 푸는 방법은 같아요'}</span>
                  </span>
                </button>
              )}
              <MarkRow qid={qid} />
              <button type="button" className="li" onClick={() => setOpen('note')}>
                <Icon name="chat" />
                <span className="grow">메모</span>
              </button>
              <button type="button" className="li" onClick={() => setOpen('report')}>
                <Icon name="flag" />
                <span className="grow">오류 신고</span>
              </button>
            </div>
          )}
          <button type="button" className="btn ghost block" onClick={close}>
            닫기
          </button>
        </div>
      </Sheet>

      <Sheet open={open === 'twin'} onClose={close} label="숫자를 바꾼 문제">
        <div className="stack">
          <SheetHead>숫자를 바꾼 문제예요</SheetHead>
          <p className="muted">답이 기억나도 다시 풀어 볼 수 있게 숫자와 정답을 바꿨어요. 푸는 방법은 책과 같아요.</p>
          <p className="muted">늘 책에 있는 숫자로 풀고 싶으면 설정의 「문제 세트」에서 바꿔 주세요. 다음 세트부터 책 그대로 나와요.</p>
          {canSwap && (
            <button type="button" className="btn ghost block" onClick={swap}>
              책에 있는 숫자로 풀기
            </button>
          )}
          <button type="button" className="btn text block" onClick={close}>
            닫기
          </button>
        </div>
      </Sheet>

      <Sheet open={open === 'map'} onClose={close} label="문제 번호">
        <div className="stack">
          <SheetHead>{openLeft.length ? `${openLeft.length}문제가 비어 있어요` : '모두 답했어요'}</SheetHead>
          <NumberMap
            run={run}
            current={i}
            onGo={(k) => {
              close();
              move(k);
            }}
          />
          <button type="button" className="btn block" onClick={settled(() => setOpen('submit'))}>
            제출
          </button>
        </div>
      </Sheet>

      <Sheet open={open === 'submit'} onClose={close} label="제출">
        <div className="stack">
          <SheetHead>{openLeft.length ? `아직 ${openLeft.length}문제가 비어 있어요` : '제출할까요?'}</SheetHead>
          <p className="muted">
            {openLeft.length ? '비워 둔 문제는 안 푼 문제로 남아요. ' : `${n}문제에 모두 답했어요. `}
            제출하면 답을 바꿀 수 없어요.
          </p>
          {lost > 0 && <LostNote n={lost} />}
          {openLeft.length > 0 && (
            <button
              type="button"
              className="btn block"
              onClick={settled(() => {
                close();
                move(run.qids.indexOf(openLeft.find((id) => run.qids.indexOf(id) > i) ?? openLeft[0]));
              })}
            >
              빈 문제로 가기
            </button>
          )}
          <button type="button" className={`btn block ${openLeft.length || lost ? 'ghost' : ''}`} onClick={settled(handIn)}>
            {openLeft.length || lost ? '이대로 제출' : '제출하고 결과 보기'}
          </button>
          {!openLeft.length && (
            <button type="button" className="btn text block" onClick={close}>
              더 볼게요
            </button>
          )}
        </div>
      </Sheet>

      <Sheet open={open === 'leave'} onClose={close} label="그만 풀기">
        <div className="stack">
          <SheetHead>여기서 멈출까요?</SheetHead>
          <p className="muted">
            {total}문제 중 {n}문제를 풀었어요. 답은 모두 저장돼 있어요.
          </p>
          {lost > 0 && <LostNote n={lost} />}
          <button type="button" className="btn block" onClick={leave}>
            나중에 이어서
          </button>
          {n > lost && (
            <button type="button" className="btn ghost block" onClick={settled(handIn)}>
              여기까지 채점
            </button>
          )}
          <button type="button" className="btn text block" onClick={close}>
            계속 풀기
          </button>
        </div>
      </Sheet>
    </div>
  );
}

/** Answers whose pack or numbers are gone: they are safe until the set is handed in. */
const LostNote = ({ n }: { n: number }) => <p>답한 {n}문제는 휴대폰에서 지워져서 지금 채점할 수 없어요. 문제팩 화면에서 다시 받은 뒤에 제출해 주세요.</p>;

let unlocked = false;
/** iOS lets sound start only from a tap */
function unlockOnce() {
  if (unlocked || !useStore.getState().settings.sound) return;
  unlocked = true;
  unlockAudio();
}

function NumberMap({ run, current, onGo }: { run: AptRun; current: number; onGo: (i: number) => void }) {
  const marks = useStore((s) => s.marks);
  return (
    <>
      <div className="pl-map">
        {run.qids.map((id, k) => {
          const done = isAnswered(run.answers[id]);
          const mark = !!marks[id];
          return (
            <button
              key={id}
              type="button"
              className={`num ${done ? 'done' : ''} ${k === current ? 'now' : ''}`}
              aria-current={k === current || undefined}
              aria-label={`${k + 1}번, ${done ? '답함' : '비어 있음'}${mark ? ', 북마크' : ''}`}
              onClick={() => onGo(k)}
            >
              {k + 1}
              {mark && <Icon name="bookmark" size={13} />}
            </button>
          );
        })}
      </div>
      <p className="pl-legend small muted">
        <span>
          <i className="done" /> 답함
        </span>
        <span>
          <i /> 비어 있음
        </span>
        <span>
          <Icon name="bookmark" size={14} /> 북마크
        </span>
      </p>
    </>
  );
}
