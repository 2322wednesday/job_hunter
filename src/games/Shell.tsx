// Around every game: the bar at the top, countdown, pause, leaving, booking and the result.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { GameInfo, GameMode, GameModule, Options, PlayReport } from './types';
import { Stage, useStage, type Hud } from './stage';
import { answersIn, bookGame, MIN_ANSWERS, type Played } from './booking';
import { clearTap, wasTapped } from './launch';
import { persistNow } from '../state/store';
import { unlockAudio } from '../lib/sfx';
import { hashQuery } from '../lib/router';
import { Icon } from '../components/Icon';
import { useBackGuard } from './ui/guard';
import { bookLeft, forgetOpen, noteOpen } from './ui/open';
import { Result, type Done } from './ui/Result';
import { GameSign } from './ui/Sign';
import { earlyVariant, stoppedWords } from './ui/words';

/** `?speed=8` makes a whole game run faster (development only). */
const speed = () => (import.meta.env.DEV ? Number(hashQuery().get('speed')) || 1 : 1);

/** a phone lying on its side: too low for a board and an answer pad */
const LYING = '(orientation: landscape) and (max-height: 430px)';

export function GameShell({ info, module, mode, opts }: { info: GameInfo; module: GameModule; mode: GameMode; opts: Options }) {
  const [go, setGo] = useState(wasTapped);
  const [round, setRound] = useState(0);
  const [done, setDone] = useState<Done | null>(null);
  /** set by the running play: opens its pause card */
  const ask = useRef<(() => void) | null>(null);
  useEffect(clearTap, []);
  const variant = module.variant(opts, mode);

  const { leave, arm } = useBackGuard(go, `/games/${info.id}`, () => {
    ask.current?.();
    return !!ask.current;
  });

  if (!go)
    return (
      <div className="gm-shell gm-ready">
        <GameSign id={info.id} size={72} />
        <div className="title">{info.name}</div>
        <p>{info.line}</p>
        <p className="small muted">{mode === 'real' ? `실전처럼 · 약 ${info.minutes}분` : `연습 · ${variant}`}</p>
        <button
          type="button"
          className="btn block"
          onClick={() => {
            unlockAudio();
            setGo(true);
          }}
        >
          {mode === 'real' ? '실전처럼 시작' : '연습 시작'}
        </button>
        <button type="button" className="btn text" onClick={leave}>
          나가기
        </button>
        <Upright />
      </div>
    );

  if (done)
    return (
      <Result
        info={info}
        mode={mode}
        variant={variant}
        done={done}
        onAgain={() => {
          unlockAudio();
          setDone(null);
          setRound((n) => n + 1);
        }}
        onClose={leave}
      />
    );

  return (
    <Playing
      key={round}
      info={info}
      module={module}
      mode={mode}
      opts={opts}
      variant={variant}
      ask={ask}
      onResume={arm}
      onLeave={leave}
      onDone={(played, stopped) => {
        const booked = bookGame(played);
        void persistNow();
        setDone({ report: played.report, booked, finished: played.finished, stopped, paused: played.paused });
      }}
    />
  );
}

interface PlayingProps {
  info: GameInfo;
  module: GameModule;
  mode: GameMode;
  opts: Options;
  variant: string;
  ask: { current: (() => void) | null };
  onResume: () => void;
  onLeave: () => void;
  onDone: (p: Played, stopped?: string) => void;
}

function Playing({ info, module, mode, opts, variant, ask, onResume, onLeave, onDone }: PlayingProps) {
  const [t] = useState(() => new Stage(speed()));
  const view = useStage(t);
  /** the learner pressed x or "back" (the pause card asks), or the app was in the background (it only waits) */
  const [quit, setQuit] = useState(false);
  /** booked or thrown away: whatever comes now does not count */
  const over = useRef(false);
  /** when the open pause began: a play that ends there belongs to that study day, not to the next morning */
  const since = useRef(0);
  const { Play } = module;

  /** what a play that stops here is worth */
  const soFar = useCallback(
    (): Played => ({
      id: info.id,
      mode,
      variant: mode === 'practice' ? earlyVariant(variant) : variant,
      report: t.partial?.() ?? { score: 0, ok: 0, n: 0 },
      seconds: t.now() / 1000,
      finished: false,
      paused: true,
      at: t.getView().paused ? since.current : Date.now(),
    }),
    [info.id, mode, variant, t],
  );

  const pause = useCallback(
    (asked: boolean) => {
      setQuit(asked);
      if (!t.getView().paused) since.current = Date.now();
      t.pause();
    },
    [t],
  );
  const resume = useCallback(() => {
    forgetOpen();
    onResume();
    t.resume();
  }, [onResume, t]);

  useEffect(() => {
    ask.current = () => pause(true);
    return () => {
      ask.current = null;
    };
  }, [ask, pause]);

  // the app goes to the background: perhaps for good, so the answers so far are noted
  useEffect(() => {
    const onHide = (e: Event) => {
      if (e.type === 'visibilitychange' && document.visibilityState !== 'hidden') return;
      if (over.current || !t.getView().running) return;
      noteOpen(soFar());
      if (!t.getView().paused) pause(false);
    };
    const lying = window.matchMedia(LYING);
    const onTurn = () => lying.matches && !t.getView().paused && pause(false);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onHide);
    lying.addEventListener('change', onTurn);
    if (import.meta.env.DEV) (window as unknown as { __stage?: Stage }).__stage = t;
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onHide);
      lying.removeEventListener('change', onTurn);
    };
  }, [t, pause, soFar]);

  // the page is left by its address (or "back" twice): a layout effect, because the script ends with the passive
  // ones and takes `partial` away
  useLayoutEffect(
    () => () => {
      if (over.current || !t.partial) return;
      const left = soFar();
      over.current = true;
      forgetOpen();
      if (answersIn(left.report) >= MIN_ANSWERS) queueMicrotask(() => bookLeft(left));
    },
    [t, soFar],
  );

  // the screen must not go dark while the learner memorises something
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let gone = false;
    void navigator.wakeLock?.request('screen').then(
      (l) => (gone ? void l.release() : (lock = l)),
      () => undefined,
    );
    return () => {
      gone = true;
      void lock?.release();
    };
  }, [view.paused]);

  // Escape pauses and goes on; while the pause card is open the keys of the game sleep
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { paused, running } = t.getView();
      if (e.key === 'Escape' && !e.repeat && running) {
        e.preventDefault();
        if (paused) resume();
        else pause(true);
      }
      if (paused || e.key === 'Escape') e.stopPropagation();
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [t, pause, resume]);

  const finish = (report: PlayReport) => {
    if (over.current) return;
    over.current = true;
    forgetOpen();
    onDone({ id: info.id, mode, variant, report, seconds: t.now() / 1000, finished: true, paused: view.broken });
  };

  const stop = () => {
    if (over.current) return;
    over.current = true;
    forgetOpen();
    const left = soFar();
    if (mode === 'practice' && answersIn(left.report) >= MIN_ANSWERS) return onDone(left, stoppedWords(view.hud, left.seconds));
    if (answersIn(left.report) >= MIN_ANSWERS) bookLeft(left);
    onLeave();
  };

  return (
    <div className="gm-shell" onContextMenu={(e) => e.preventDefault()}>
      <header className="gm-bar">
        <button
          type="button"
          className="icon-btn"
          aria-label="그만하기"
          disabled={view.paused}
          onClick={(e) => {
            e.currentTarget.blur(); // the space bar belongs to the game
            pause(true);
          }}
        >
          <Icon name="x" />
        </button>
        <div className="gm-bar-label">{view.hud.label ?? info.name}</div>
        {view.hud.right !== undefined && <span className="gm-right num">맞힘 {view.hud.right}</span>}
        {view.hud.of !== undefined && (
          <span className="gm-step num">
            {view.hud.step}/{view.hud.of}
          </span>
        )}
        <TimeLeft t={t} hud={view.hud} />
      </header>
      <TimeBar t={t} hud={view.hud} />
      <div className="gm-stage" inert={!!view.card || view.paused}>
        <Play t={t} mode={mode} opts={opts} onDone={finish} />
      </div>
      {view.card && !view.paused && (
        <div className="gm-card" role="status">
          {view.card.n > 0 && <div className="gm-count pixel">{view.card.n}</div>}
          <div className="gm-card-t">{view.card.text}</div>
          <Upright />
        </div>
      )}
      {view.paused && <Paused quit={quit} mode={mode} answered={t.partial ? answersIn(t.partial()) : 0} onResume={resume} onStop={stop} />}
    </div>
  );
}

function Paused({ quit, mode, answered, onResume, onStop }: { quit: boolean; mode: GameMode; answered: number; onResume: () => void; onStop: () => void }) {
  const some = mode === 'practice' && answered >= MIN_ANSWERS;
  return (
    <div className="gm-card" role="dialog" aria-label={quit ? '그만할까요?' : '잠깐 멈췄어요'}>
      <div className="title">{quit ? '그만할까요?' : '잠깐 멈췄어요'}</div>
      {mode === 'real' ? <p className="muted">실전은 끝까지 해야 기록에 남아요.</p> : some && <p className="muted">지금까지 답한 {answered}개로 결과를 볼 수 있어요.</p>}
      <Upright />
      <div className="gm-pause-btns">
        <button type="button" className="btn block" autoFocus onClick={onResume}>
          계속하기
        </button>
        <button type="button" className="btn ghost block" onClick={onStop}>
          {some ? '결과 보기' : '나가기'}
        </button>
      </div>
    </div>
  );
}

/** Seen only when the phone lies on its side (games.css). */
const Upright = () => <p className="gm-upright small muted">휴대폰을 세로로 세우면 더 편해요.</p>;

/** The time of a question or round as a bar that runs empty; drawn without React so that nothing re-renders. */
function TimeBar({ t, hud }: { t: Stage; hud: Hud }) {
  const bar = useRef<HTMLElement>(null);
  const { endsAt, total, frozen } = hud;
  useEffect(() => {
    let id = 0;
    let first = true;
    const draw = () => {
      if (endsAt !== undefined && frozen === undefined) id = requestAnimationFrame(draw);
      if (!first && t.getView().card?.n) return; // counting down after a break: that time is given back
      first = false;
      const left = endsAt !== undefined && total ? Math.max(0, Math.min(1, (frozen ?? endsAt - t.now()) / total)) : 0;
      if (bar.current) bar.current.style.transform = `scaleX(${left})`;
    };
    draw();
    return () => cancelAnimationFrame(id);
  }, [t, endsAt, total, frozen]);
  return (
    <div className="gm-time" aria-hidden>
      <i ref={bar} />
    </div>
  );
}

function TimeLeft({ t, hud }: { t: Stage; hud: Hud }) {
  const [sec, setSec] = useState<number>();
  const { endsAt, clock, frozen } = hud;
  useEffect(() => {
    if (!clock || endsAt === undefined) return setSec(undefined);
    const tick = () => setSec(Math.max(0, Math.ceil((frozen ?? endsAt - t.now()) / 1000)));
    tick();
    if (frozen !== undefined) return;
    const id = setInterval(() => t.getView().card?.n || tick(), 200); // see TimeBar
    return () => clearInterval(id);
  }, [t, endsAt, clock, frozen]);
  if (sec === undefined) return null;
  return (
    <span className="gm-clock num" role="timer">
      {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')}
    </span>
  );
}
