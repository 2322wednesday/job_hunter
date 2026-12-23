// 숫자 누르기: wait for the signal, then tap the lit number, or 1 to 9 on a shuffled pad with two exceptions.
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { GameModule, PlayProps } from '../types';
import { useScript } from '../stage';
import { Board, int, oneOf, Pad, Tap, useKeys } from '../kit';
import { HamFace } from '../art';
import { sfx } from '../../lib/sfx';
import { judge, makeTask, mixes, ORDER, tapsOf, type Level, type Task } from './task';
import { MiniPad, Rule } from './pads';
import { reason, report, type Trial } from './report';
import './numbers.css';

type Kind = 'light' | 'order';
const GAP = 300;
const READY = [2000, 2900] as const;
const AFTER = 1000;
/** nobody sees a signal and taps within this time: the finger was already on its way */
const BLIND = 100;
const REAL_TIME: Record<Kind, number> = { light: 60_000, order: 120_000 };
const LABEL: Record<Kind, string> = { light: '불 켜진 숫자', order: '순서대로' };
const LEVEL: Record<Level, string> = { twice: '두 번만', mixed: '두 번·건너뛰기 하나씩', real: '실전 규칙' };
const TASK: Record<Kind, string> = {
  light: '불이 켜지는 숫자를 눌러요.\n그 전에 누르면 안 돼요.',
  order: '숫자가 섞이면\n규칙대로 1부터 9까지 눌러요.',
};

interface View {
  kind: Kind;
  /** wait: nothing may be tapped · go: after the signal · over: the trial is decided */
  phase: 'wait' | 'go' | 'over';
  lit?: number;
  task?: Task;
  /** taps done */
  done: number;
  trial?: Trial;
}

function Play({ t, mode, opts, onDone }: PlayProps) {
  const real = mode === 'real';
  const level = real ? 'real' : (opts.rule as Level);
  const kinds: Kind[] = real || opts.round === 'both' ? ['light', 'order'] : [opts.round as Kind];
  const [v, setV] = useState<View>({ kind: kinds[0], phase: 'wait', done: 0 });
  /** accepted taps per key, so that every one shows, also two on the same key */
  const [hits, setHits] = useState<number[]>(() => ORDER.map(() => 0));
  /** when the signal was really on the screen */
  const seen = useRef(Infinity);

  useScript(
    t,
    async () => {
      const trials: Trial[] = [];
      t.partial = () => report(trials);
      const mix = mixes(level);
      let right = 0;

      for (const [r, kind] of kinds.entries()) {
        const ms = real || opts.time === 'real' ? REAL_TIME[kind] : Number(opts.time) * 1000;
        setV({ kind, phase: 'wait', done: 0 });
        t.hud({ label: kinds.length > 1 ? `${r + 1}라운드 · ${LABEL[kind]}` : LABEL[kind], right: real ? undefined : right, endsAt: undefined });
        await t.countdown(TASK[kind]);
        const end = t.now() + ms;
        const left = () => end - t.now();
        t.hud({ endsAt: end, total: ms, clock: true });
        let last: number[] | undefined;

        while (left() > 0) {
          const now = kind === 'order' ? mix.next().value : null;
          // decided = on the list: a break during the message after it does not play it again
          const trial = await t.trial(async (): Promise<Trial | undefined> => {
            // after a break another pad and another number: this one could be studied
            const task = now ? makeTask(now, last) : undefined;
            const lit = now ? undefined : int(Math.random, 1, 9);
            last = task?.pad;
            t.key = t.wrong = undefined;
            seen.current = Infinity;
            setV({ kind, phase: 'wait', done: 0 });
            await t.wait(Math.min(GAP, left()));
            if (await t.answer(Math.min(int(Math.random, ...READY), left()))) return { lit, task, fail: 'early' };
            if (left() <= 0) return undefined;

            flushSync(() => setV({ kind, phase: 'go', lit, task, done: 0 }));
            requestAnimationFrame(() => (seen.current = t.now()));
            const taps = task ? tapsOf(task) : [lit!];
            t.key = taps;
            t.wrong = () => {
              const k = int(Math.random, 0, taps.length - 1);
              return [...taps.slice(0, k), oneOf(Math.random, ORDER.filter((d) => d !== taps[k]))];
            };
            for (let done = 0; ; ) {
              const a = await t.answer<number>(left());
              if (!a) return undefined;
              if (a.value !== taps[done]) {
                if (done === 0 && t.now() < seen.current + BLIND) return { lit, task, fail: 'early' };
                return { lit, task, fail: task ? judge(task, done, a.value)! : 'other', tap: a.value, want: taps[done] };
              }
              done++;
              setV({ kind, phase: 'go', lit, task, done });
              if (done === taps.length) return { lit, task, ms: Math.max(0, t.now() - seen.current) };
            }
          });
          t.key = t.wrong = undefined;
          if (!trial) break;
          trials.push(trial);
          if (!real) {
            if (trial.fail) sfx.wrong();
            else {
              sfx.correct();
              t.hud({ right: ++right });
            }
          }
          await t.trial(async () => {
            setV((x) => ({ ...x, phase: 'over', trial }));
            await t.wait(AFTER);
          });
        }
        // also keeps a late tap off the buttons of the result
        await t.card('시간이 다 됐어요', 1200);
      }
      return report(trials);
    },
    onDone,
  );

  const { kind, phase, task, lit, done, trial } = v;
  const pad = task?.pad ?? ORDER;
  const tap = (d: number) => {
    if (t.give(d)) setHits((h) => h.map((n, i) => (pad[i] === d ? n + 1 : n)));
  };
  // on a computer: only where finding the key is not the task
  useKeys(Object.fromEntries(ORDER.flatMap((d) => [`Digit${d}`, `Numpad${d}`].map((c) => [c, () => kind === 'light' && tap(d)]))));

  const look = (d: number) => {
    if (phase !== 'over' || !trial) return undefined;
    if (d === trial.tap) return 'bad';
    return !trial.fail ? (d === lit ? 'ok' : undefined) : !real && d === trial.want ? 'ok' : undefined;
  };
  // keys wake up only when they may be tapped; in round 1 nothing but the lit one changes
  const asleep = kind === 'light' || phase === 'wait' || trial?.fail === 'early';
  const say = trial && phase === 'over' ? (trial.fail ? '실패' : '성공') : phase === 'wait' ? '기다려요' : '';

  return (
    <>
      <Board className="gm-nu-board">
        <div className="gm-nu-face">
          <HamFace look={phase !== 'over' ? 'plain' : trial?.fail ? 'oh' : 'happy'} />
        </div>
        <div role="status">
          <div className="gm-nu-say" data-look={phase !== 'over' ? undefined : trial?.fail ? 'bad' : 'ok'}>
            {say}
          </div>
          <p className="gm-nu-why">{phase === 'over' && trial?.fail ? reason(trial) : ''}</p>
        </div>
        <div className="gm-nu-dots" aria-hidden>
          {kind === 'order' && Array.from({ length: done }, (_, i) => <i key={i} />)}
        </div>
      </Board>
      {kind === 'order' && (
        <div className="gm-nu-line">
          <Rule task={task} kinds={level === 'twice' ? ['twice'] : ['twice', 'skip']} />
        </div>
      )}
      <Pad cols={3} className="gm-nu-pad">
        {pad.map((d, i) => (
          <Tap
            key={i}
            className="gm-nu-key num"
            data-asleep={asleep || undefined}
            data-lit={d === lit || undefined}
            data-hit={hits[i] ? (hits[i] % 2 ? 'a' : 'b') : undefined}
            disabled={phase === 'over'}
            look={look(d)}
            onTap={() => tap(d)}
          >
            {d}
            {look(d) && <i aria-hidden>{look(d) === 'bad' ? '✕' : '○'}</i>}
          </Tap>
        ))}
      </Pad>
    </>
  );
}

const EXAMPLE: Task = { pad: [6, 1, 8, 3, 9, 5, 2, 7, 4], twice: [3, 7], skip: [5] };

const game: GameModule = {
  options: [
    { key: 'round', label: '라운드', start: 'order', choices: [{ value: 'light', label: '불 켜진 숫자' }, { value: 'order', label: '순서대로' }, { value: 'both', label: '둘 다' }] },
    {
      key: 'rule',
      label: '규칙',
      start: 'twice',
      choices: [{ value: 'twice', label: '두 번만' }, { value: 'mixed', label: '두 번 하나, 건너뛰기 하나' }, { value: 'real', label: '실전' }],
      hint: '순서대로에서만 써요. 실전은 두 번과 건너뛰기를 합쳐 세 개예요.',
    },
    { key: 'time', label: '시간', start: '60', choices: [{ value: '30', label: '30초' }, { value: '60', label: '60초' }, { value: 'real', label: '실전' }], hint: '실전은 불 켜진 숫자 60초, 순서대로 120초예요.' },
  ],
  variant: (o, mode) => {
    if (mode === 'real') return '실전';
    const round = o.round === 'both' ? '둘 다' : LABEL[o.round as Kind];
    // the times of 실전 by their length, so that equal plays are compared
    const time = o.time !== 'real' ? `${o.time}초` : o.round === 'both' ? '60초, 120초' : `${REAL_TIME[o.round as Kind] / 1000}초`;
    return [round, ...(o.round === 'light' ? [] : [LEVEL[o.rule as Level]]), time].join(' · ');
  },
  Guide: () => (
    <>
      <figure className="gm-nu-guide">
        <MiniPad pad={ORDER} lit={5} />
        <figcaption>
          <b>1라운드</b>
          기다리다가 불이 켜진 숫자를 바로 눌러요.
        </figcaption>
      </figure>
      <figure className="gm-nu-guide">
        <MiniPad pad={EXAMPLE.pad} />
        <figcaption>
          <b>2라운드</b>
          숫자가 섞이면 1부터 9까지 차례로 눌러요. 규칙이 두 가지 있어요.
          <Rule task={EXAMPLE} small />
        </figcaption>
      </figure>
      <p className="gm-nu-seq num" aria-label="누르는 순서: 1, 2, 3, 3, 4, 6, 7, 7, 8, 9">
        {ORDER.map((d) => (
          <span key={d} className={EXAMPLE.twice.includes(d) ? 'twice' : EXAMPLE.skip.includes(d) ? 'skip' : ''}>
            {EXAMPLE.twice.includes(d) ? `${d} ${d}` : d}
          </span>
        ))}
      </p>
      <p>신호가 오기 전에 누르거나 한 번이라도 틀리면 그 판은 실패예요. 정해진 시간 안에 많이 성공하면 돼요.</p>
    </>
  ),
  tips: [
    '신호는 2초가 지나야 와요. 미리 누르면 한 판을 통째로 잃어요.',
    '2라운드는 바로 누르지 말고 규칙부터 1초 읽어요.',
    '규칙을 한 번 말해요. “셋 일곱 두 번, 다섯 빼고”처럼요.',
    '누르는 동안 눈은 벌써 다음 숫자를 찾아요.',
  ],
  source: '규칙은 공개된 안내를 따랐어요. 60초와 120초, 신호까지 2~2.9초는 응시 후기와 연습 사이트로 알려진 숫자예요.',
  Play,
};
export default game;
