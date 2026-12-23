// 도형 회전하기: turn the left picture into the right one with as few steps as possible, in the head.
import { useEffect, useState } from 'react';
import type { GameModule, PlayProps, PlayReport } from '../types';
import { useScript } from '../stage';
import { Board, median, Pad, tally, Tap, useKeys } from '../kit';
import { sfx } from '../../lib/sfx';
import { after, OPS, questions, same, shortest, slip, type Look, type Op, type Question } from './looks';
import { blockFigures } from './blocks';
import { Figure, letterFigures, OP_NAME, OpIcon, type Fig } from './figure';
import './rotate.css';

type Kind = 'letter' | 'block';
type Act = Op | 'undo' | 'clear' | 'submit' | 'next';
type Verdict = 'best' | 'longer' | 'wrong';

const KIND: Record<Kind, string> = { letter: '글자', block: '블록' };
const CLICKS = 20;
const SLOTS = 8;
const LOW = 5;
const ROUND = 180_000;

interface Trial {
  kind: Kind;
  q: Question<Fig>;
  steps: Op[];
  verdict: Verdict;
  ms: number;
}

interface View {
  q: Question<Fig>;
  steps: Op[];
  clicks: number;
  /** a ninth step was wanted */
  full?: boolean;
  /** handed in; `verdict` only in 연습 */
  sent?: boolean;
  verdict?: Verdict;
  /** play time at which this was shown */
  at: number;
}

/** of all shortest ways the one that begins like mine */
function wayLike(q: Question<Fig>, mine: Op[]): Op[] {
  const shared = (w: Op[]) => {
    const i = w.findIndex((op, k) => op !== mine[k]);
    return i < 0 ? w.length : i;
  };
  return shortest(q.start, q.target).reduce((a, b) => (shared(b) > shared(a) ? b : a));
}

function report(trials: Trial[]): PlayReport {
  const ok = trials.filter((x) => x.verdict !== 'wrong');
  const extra = ok.reduce((n, x) => n + x.steps.length - x.q.min, 0) / (ok.length || 1);
  const good = (x: Trial) => x.verdict !== 'wrong';
  const parts = { ...tally(trials, (x) => KIND[x.kind], good), ...tally(trials, (x) => (x.q.mirror ? '뒤집기 있음' : '돌리기만'), good, ['뒤집기 있음', '돌리기만']) };
  const wrong = trials.filter((x) => x.verdict === 'wrong');
  const mirrored = wrong.filter((x) => slip(after(x.q.start, x.steps), x.q.target) === 'mirror').length;
  const time = median(ok.map((x) => x.ms));
  return {
    score: ok.length,
    ok: ok.length,
    n: trials.length,
    rt: time,
    parts,
    facts: ok.length
      ? [
          { label: '평균 추가 단계', value: `${Math.round(extra * 10) / 10}번` },
          { label: '한 문제에', value: `${Math.round(time! / 1000)}초` },
        ]
      : [],
    advice: !trials.length
      ? undefined
      : ok.length / trials.length < 0.8
        ? mirrored * 2 >= wrong.length
          ? '뒤집혔는지를 자주 잘못 봤어요. 꼬리나 튀어나온 칸이 어느 쪽에 있는지 먼저 보고, 반대쪽이면 한 번만 뒤집어요.'
          : '각도가 자주 달랐어요. 45°씩 몇 칸 남았는지 세고 나서 눌러요. 뒤집는 문제는 뒤집은 모습부터 세요.'
        : extra >= 0.4
          ? '정답이지만 돌아간 길이 많았어요. 어떤 문제든 세 번이면 충분해요.'
          : '거의 가장 짧은 길로 풀었어요. 다음에는 조금 더 빨리 해 봐요.',
    review: <Missed trials={trials} />,
  };
}

function Play({ t, mode, opts, onDone }: PlayProps) {
  const real = mode === 'real';
  const [v, setV] = useState<View>();
  const [sure, setSure] = useState(false);

  useScript(
    t,
    async () => {
      const rounds: { kind: Kind; ms?: number; n?: number }[] = real
        ? [{ kind: 'letter', ms: ROUND }, { kind: 'block', ms: ROUND }]
        : [{ kind: opts.fig === 'block' ? 'block' : 'letter', ...(opts.n === 'time' ? { ms: ROUND } : { n: Number(opts.n) }) }];
      const trials: Trial[] = [];
      t.partial = () => report(trials);
      let right = 0;

      for (const [r, { kind, ms, n }] of rounds.entries()) {
        const next = questions<Fig>(kind === 'block' ? blockFigures() : letterFigures(), Math.random, !real);
        let q = next();
        setV({ q, steps: [], clicks: CLICKS, at: t.now() });
        t.hud({ label: real ? `${r + 1}라운드 · ${KIND[kind]}` : KIND[kind], step: 0, of: n, right: real ? undefined : 0, endsAt: undefined });
        await t.countdown(real && r ? '이번에는 블록이에요' : '왼쪽 그림을 오른쪽 그림과 같게 만들어요');
        let end = ms && t.now() + ms;
        t.hud({ endsAt: end, total: ms, clock: !!ms });

        for (let i = 1; end ? t.now() < end : i <= n!; i++) {
          await t.trial(
            async () => {
              t.hud({ step: i });
              const from = t.now();
              let steps: Op[] = [];
              let clicks = CLICKS;
              const draw = (more?: Partial<View>) => setV({ q, steps, clicks, at: t.now(), ...more });
              draw();
              const [best] = shortest(q.start, q.target);
              t.key = [...best, 'submit'];
              t.wrong = [...best, 'R', 'submit', ...(real ? [] : ['next'])];
              for (;;) {
                const a = await t.answer<Act>(end ? end - t.now() : undefined);
                if (!a) return; // time over: the open question does not count
                const act = a.value;
                if (act === 'next') continue;
                if (act === 'submit') {
                  if (steps.length || !clicks) break;
                  continue;
                }
                if (!clicks) continue;
                if (act === 'undo' || act === 'clear') {
                  if (!steps.length) continue;
                  steps = act === 'undo' ? steps.slice(0, -1) : [];
                } else if (steps.length === SLOTS) {
                  draw({ full: true });
                  continue;
                } else steps = [...steps, act];
                clicks--;
                draw();
              }

              const verdict = !same(after(q.start, steps), q.target) ? 'wrong' : steps.length > q.min ? 'longer' : 'best';
              trials.push({ kind, q, steps, verdict, ms: t.now() - from });
              if (real) {
                draw({ sent: true });
                await t.wait(450);
              } else {
                if (verdict === 'wrong') sfx.wrong();
                else {
                  sfx.correct();
                  t.hud({ right: ++right });
                }
                draw({ sent: true, verdict });
                // reading costs no time of a round
                const left = end && end - t.now();
                t.hud({ frozen: left });
                if (verdict === 'best') await t.wait(1300);
                else {
                  t.key = 'next';
                  t.wrong = undefined;
                  while ((await t.answer<Act>())?.value !== 'next');
                }
                if (left) t.hud({ endsAt: (end = t.now() + left), frozen: undefined });
              }
              q = next();
            },
            { hold: true },
          );
        }
        if (ms) await t.card('시간이 다 됐어요', 1200);
      }
      return report(trials);
    },
    onDone,
  );

  useEffect(() => {
    if (!sure) return;
    const id = setTimeout(() => setSure(false), 2500);
    return () => clearTimeout(id);
  }, [sure]);

  const done = !!v?.verdict && v.verdict !== 'best';
  const give = (a: Act) => {
    setSure(false);
    // the second half of a double tap on 제출 must not wipe the explanation away
    if (a === 'next' && (!v || t.now() - v.at < 350)) return;
    t.give(a);
  };
  const go = () => give(done ? 'next' : 'submit');
  useKeys({ ArrowLeft: () => give('L'), ArrowRight: () => give('R'), KeyH: () => give('H'), KeyV: () => give('V'), Backspace: () => give('undo'), Enter: go });
  if (!v) return null;

  const { q, steps, clicks, verdict } = v;
  const idle = done || (!clicks && !v.sent);
  const none = idle || !steps.length;
  const lost = slip(after(q.start, steps), q.target);
  const say = verdict
    ? { best: `${steps.length}번, 가장 짧은 길이에요`, longer: `맞았어요. ${q.min}번이면 충분해요`, wrong: lost === 'mirror' ? '목표를 거울에 비춘 모습이에요' : '뒤집기는 맞고 각도가 달라요' }[verdict]
    : v.sent
      ? '제출했어요'
      : !clicks
        ? '이제 제출만 할 수 있어요'
        : v.full
          ? '8칸이 다 찼어요'
          : '';

  return (
    <>
      <Board className={`gm-ro-board ${real ? '' : 'band'}`}>
        <div className="gm-ro-pair" data-look={verdict && (verdict === 'wrong' ? 'bad' : 'ok')}>
          <Pic say={done ? '내가 만든 모습' : '처음'} fig={q.figure} look={done ? after(q.start, steps) : q.start} mark />
          <Arrow />
          <Pic say="목표" fig={q.figure} look={q.target} mark={verdict !== 'wrong'} />
        </div>
        <ol className="gm-ro-slots" aria-label="누른 순서">
          {Array.from({ length: SLOTS }, (_, i) => (
            <li key={i} className={steps[i] ? 'on' : ''}>
              {steps[i] && <OpIcon op={steps[i]} size={24} />}
            </li>
          ))}
        </ol>
        <div className="gm-ro-line">
          <span role="status">{say}</span>
          <span className={`num ${clicks <= LOW ? 'low' : ''}`}>
            남은 클릭 <b>{clicks}</b>
          </span>
        </div>
        {!real && (
          <div className="gm-ro-band">
            {done ? (
              <Way q={q} way={wayLike(q, steps)} />
            ) : (
              opts.view === 'on' && (
                <figure className="gm-ro-now">
                  <figcaption>지금 모습</figcaption>
                  <Figure fig={q.figure} look={after(q.start, steps)} />
                </figure>
              )
            )}
          </div>
        )}
      </Board>
      <Pad cols={4} className="gm-ro-pad">
        {OPS.map((op) => (
          <Tap key={op} disabled={idle} onTap={() => give(op)} aria-label={OP_NAME[op]}>
            <OpIcon op={op} size={32} />
            <span>{OP_NAME[op]}</span>
          </Tap>
        ))}
        <Tap disabled={none} onTap={() => give('undo')}>
          <span>하나 지움</span>
        </Tap>
        <Tap disabled={none} look={sure ? 'bad' : undefined} onTap={() => (sure ? give('clear') : setSure(true))}>
          <span>{sure ? '한 번 더 눌러요' : '전체 지움'}</span>
        </Tap>
        <Tap className="gm-ro-go" disabled={!done && !v.sent && !steps.length && !!clicks} onTap={go}>
          {done ? '다음' : '제출'}
        </Tap>
      </Pad>
    </>
  );
}

const Arrow = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" className="gm-ro-arrow" aria-hidden>
    <path d="M3 12h16M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** `mark`: takes the colour of the verdict */
const Pic = ({ say, fig, look, mark }: { say: string; fig: Fig; look: Look; mark?: boolean }) => (
  <figure className={`gm-ro-pic ${mark ? 'mark' : ''}`}>
    <figcaption>{say}</figcaption>
    <Figure fig={fig} look={look} />
  </figure>
);

/** One shortest way, picture by picture. */
function Way({ q, way }: { q: Question<Fig>; way: Op[] }) {
  return (
    <figure className="gm-ro-way">
      <figcaption>가장 짧은 길 {way.length}번</figcaption>
      <Walk fig={q.figure} start={q.start} way={way} />
    </figure>
  );
}

const Walk = ({ fig, start, way }: { fig: Fig; start: Look; way: Op[] }) => (
  <div className="gm-ro-walk">
    <Figure fig={fig} look={start} />
    {way.flatMap((op, i) => [<OpIcon key={`o${i}`} op={op} size={22} />, <Figure key={i} fig={fig} look={after(start, way.slice(0, i + 1))} />])}
  </div>
);

/** Wrong questions first, then those with a shorter way. */
function Missed({ trials }: { trials: Trial[] }) {
  const list = [...trials.filter((x) => x.verdict === 'wrong'), ...trials.filter((x) => x.verdict === 'longer')];
  if (!list.length) return <p className="center muted">{trials.length ? '모두 가장 짧은 길로 풀었어요.' : '푼 문제가 없어요.'}</p>;
  return (
    <ul className="gm-ro-missed">
      {list.map((x, i) => (
        <li key={i}>
          <div className={x.verdict === 'wrong' ? 'bad' : ''}>
            <span>{x.verdict === 'wrong' ? '틀렸어요' : '맞았지만 길었어요'}</span>
            {x.steps.length ? x.steps.map((op, k) => <OpIcon key={k} op={op} size={20} />) : <span>답 없음</span>}
          </div>
          <Way q={x.q} way={wayLike(x.q, x.steps)} />
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------- how it works
const UP: Look = { m: 0, k: 0 };
const Guide = () => (
  <>
    <p>왼쪽 그림을 돌리고 뒤집어서 오른쪽 그림과 똑같이 만들어요. 쓸 수 있는 방법은 네 가지예요.</p>
    <div className="gm-ro-four">
      {OPS.map((op) => (
        <figure key={op}>
          <Walk fig="R" start={UP} way={[op]} />
          <figcaption>{OP_NAME[op]}</figcaption>
        </figure>
      ))}
    </div>
    <p>눌러도 그림은 움직이지 않아요. 바뀌는 모습을 머릿속으로 따라가요. 이 문제는 이렇게 두 번이면 돼요.</p>
    <figure className="gm-ro-way">
      <Walk fig="F" start={UP} way={['H', 'R']} />
    </figure>
    <p>한 문제에 20번까지 누를 수 있고, 순서는 8칸까지 들어가요. 지울 때도 한 번으로 세요. 적게 누를수록 좋아요.</p>
  </>
);

const game: GameModule = {
  options: [
    { key: 'fig', label: '도형', start: 'letter', choices: [{ value: 'letter', label: '글자' }, { value: 'block', label: '블록' }] },
    { key: 'view', label: '미리 보기', start: 'on', choices: [{ value: 'on', label: '켜기' }, { value: 'off', label: '끄기 (실전)' }], hint: '켜면 지금까지 누른 결과를 작은 그림으로 보여 줘요.' },
    { key: 'n', label: '문제 수', start: '5', choices: [{ value: '5', label: '5' }, { value: '10', label: '10' }, { value: 'time', label: '3분 동안' }] },
  ],
  variant: (o, mode) => (mode === 'real' ? '실전' : `${KIND[o.fig === 'block' ? 'block' : 'letter']} · ${o.view === 'on' ? '미리 보기 · ' : ''}${o.n === 'time' ? '3분' : `${o.n}문제`}`),
  Guide,
  tips: [
    '어떤 문제든 세 번이면 돼요. 네 번째를 누르고 있다면 더 짧은 길이 있어요.',
    '먼저 뒤집혔는지 봐요. Q의 꼬리나 R의 다리가 반대쪽에 있으면 뒤집기를 꼭 한 번 써요.',
    '180° 돌리기는 좌우 뒤집기와 위아래 뒤집기 두 번이면 돼요.',
    '블록은 서로 떨어진 두 칸만 따라가요. 한 칸만 보면 뒤집힌 걸 놓칠 수 있어요.',
    '머릿속에서 끝까지 정하고 눌러요. 고치는 것도 클릭으로 세요.',
  ],
  source: '글자와 블록 두 라운드, 3분씩, 클릭 20번과 8칸은 공개된 안내를 따랐어요. 나오는 글자는 응시 후기로 알려진 것이고, 블록 모양은 이 앱에서 만들었어요.',
  Play,
};
export default game;
