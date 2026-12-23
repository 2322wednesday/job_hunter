// 길 만들기: put as few diagonal fences as possible into the field so that every traveller comes out at its own burrow.
import { useState } from 'react';
import type { GameModule, PlayProps, PlayReport } from '../types';
import { useScript, useStage } from '../stage';
import { Board, median, tally, Tap, useKeys } from '../kit';
import { sfx } from '../../lib/sfx';
import { arrives, closest, countFences, noFences, solved, type Fence, type Fences, type Pair } from './field';
import { puzzles, type Level, type Puzzle } from './puzzles';
import { Cells } from './Cells';
import { cost, type Change } from './finger';
import { FenceIcon, FieldPic, WHO } from './FieldPic';
import './path.css';

type Act = Change | 'submit' | 'next' | 'again' | 'peek';
type Verdict = 'best' | 'more' | 'wrong';

const LEVEL: Record<Level, string> = { easy: '쉽게', normal: '보통', hard: '어렵게' };
const CLICKS = 20;
const LOW = 5;
const REAL = { ms: 300_000, most: 48 };
/** length of 연습 without a time limit */
const CALM = 10;

interface Trial {
  p: Puzzle;
  fences: Fences;
  verdict: Verdict;
  ms: number;
}

interface View {
  p: Puzzle;
  nth: number;
  fences: Fences;
  clicks: number;
  /** a second go at a puzzle that is already judged */
  again?: boolean;
  sent?: boolean;
  /** 연습, after 제출 */
  verdict?: Verdict;
  /** the minimal answer that is most like mine */
  answer?: Fences;
  /** the answer is shown instead of my fences */
  peek?: boolean;
  /** play time at which this was shown first */
  at: number;
}

const judge = (p: Puzzle, fences: Fences): Verdict => (!solved(fences, p.pairs) ? 'wrong' : countFences(fences) > p.min ? 'more' : 'best');
const differing = (a: Fences, b: Fences) => new Set(a.flatMap((f, i) => (f === b[i] ? [] : [i])));

function report(trials: Trial[]): PlayReport {
  const good = (x: Trial) => x.verdict !== 'wrong';
  const ok = trials.filter(good);
  const best = trials.filter((x) => x.verdict === 'best').length;
  const parts = {
    ...tally(trials, (x) => `${x.p.pairs.length}명`, good, ['2명', '3명']),
    ...tally(trials, (x) => (x.p.min > 4 ? '울타리 5개 이상' : '울타리 4개까지'), good, ['울타리 4개까지', '울타리 5개 이상']),
  };
  const time = median(ok.map((x) => x.ms));
  return {
    score: best + (ok.length - best) / 2,
    ok: ok.length,
    n: trials.length,
    okLabel: '푼 문제',
    rt: time,
    parts,
    facts: [
      { label: '최소로 푼 수', value: `${best}개` },
      ...(time === undefined ? [] : [{ label: '한 문제에', value: `${Math.round(time / 1000)}초` }]),
    ],
    advice: !trials.length
      ? undefined
      : ok.length / trials.length < 0.8
        ? '길이 어긋난 문제가 많았어요. 제출하기 전에 하나씩 손가락으로 끝까지 따라가 봐요.'
        : best / ok.length < 0.6
          ? '풀었지만 울타리를 더 쓴 문제가 많았어요. 울타리 하나를 둘이 같이 쓰는 자리를 먼저 찾아봐요.'
          : time! > 60_000
            ? '정확하게 풀었어요. 1분이 지나면 지금 답으로 내고 넘어가는 연습도 해 봐요.'
            : '적은 울타리로 잘 풀었어요.',
    review: <Missed trials={trials} />,
  };
}

function Play({ t, mode, opts, onDone }: PlayProps) {
  const real = mode === 'real';
  const [v, setV] = useState<View>();
  const [active, setActive] = useState<1 | 2>(1);
  const [ghost, setGhost] = useState<Change>();
  const { paused } = useStage(t);

  useScript(
    t,
    async () => {
      const level: Level = real ? 'normal' : (opts.level as Level);
      const ms = real ? REAL.ms : opts.time === 'free' ? undefined : Number(opts.time) * 60_000;
      const most = ms ? REAL.most : CALM;
      const next = puzzles(level);
      const trials: Trial[] = [];
      t.partial = () => report(trials);
      let right = 0;
      let p = next();
      setV({ p, nth: 1, fences: noFences(), clicks: CLICKS, at: t.now() });
      const label = (i: number) => (ms ? `${real ? '' : `${LEVEL[level]} · `}${i}번째 문제` : LEVEL[level]);
      t.hud({ label: label(1), step: 0, of: ms ? undefined : most, right: real ? undefined : 0 });
      await t.countdown('울타리를 놓아 저마다 자기 집에 가게 해요');
      let end = ms && t.now() + ms;
      t.hud({ endsAt: end, total: ms, clock: !!ms });

      for (let i = 1; i <= most && !(end && t.now() >= end); i++) {
        await t.trial(
          async () => {
            t.hud({ label: label(i), step: i });
            const from = t.now();
            let fences = noFences();
            let clicks = CLICKS;
            const draw = (more?: Partial<View>) => setV({ p, nth: i, fences, clicks, at: t.now(), ...more });

            /** placing and removing until 제출; false when the time is over. `again`: a second go, without a clock */
            const build = async (again: boolean): Promise<boolean> => {
              draw({ again });
              for (;;) {
                const a = await t.answer<Act>(end && !again ? end - t.now() : undefined);
                if (!a) return false;
                if (a.value === 'submit') {
                  if (countFences(fences) || !clicks) return true;
                } else if (typeof a.value === 'object') {
                  const price = cost(fences, a.value);
                  if (!price || price > clicks) continue;
                  fences = fences.with(a.value.cell, a.value.fence);
                  clicks -= price;
                  draw({ again });
                }
              }
            };

            const moves = p.answers[0].flatMap((fence, cell): Act[] => (fence ? [{ cell, fence }] : []));
            t.key = [...moves, 'submit'];
            t.wrong = [...moves.slice(1), 'submit', ...(real ? [] : ['next'])];
            if (!(await build(false))) return; // time over: the open puzzle does not count
            let verdict = judge(p, fences);
            trials.push({ p, fences, verdict, ms: t.now() - from });
            if (real) {
              draw({ sent: true });
              await t.wait(500);
              p = next();
              return;
            }

            if (verdict !== 'wrong') t.hud({ right: ++right });
            // look at it, try again as often as wanted: only the first go counts, and it costs no time of the round
            const left = end && end - t.now();
            t.hud({ frozen: left });
            for (;;) {
              if (verdict === 'wrong') sfx.wrong();
              else sfx.correct();
              const shown: Partial<View> = { sent: true, verdict, answer: closest(p.answers, fences), at: t.now() };
              draw(shown);
              if (verdict === 'best') {
                await t.wait(900);
                break;
              }
              t.key = 'next';
              t.wrong = undefined;
              let act: Act | undefined;
              do {
                act = (await t.answer<Act>())?.value;
                if (act === 'peek') {
                  shown.peek = !shown.peek;
                  shown.at = t.now(); // the second half of a double tap must not turn it back
                  draw(shown);
                }
              } while (act !== 'next' && act !== 'again');
              if (act === 'next') break;
              clicks = CLICKS;
              await build(true);
              verdict = judge(p, fences);
            }
            if (left) t.hud({ endsAt: (end = t.now() + left), frozen: undefined });
            p = next();
          },
          { hold: true },
        );
      }
      if (end && t.now() >= end) await t.card('시간이 다 됐어요', 1200);
      return report(trials);
    },
    onDone,
  );

  const done = !!v?.verdict && v.verdict !== 'best';
  const give = (a: Act) => {
    // the second half of a double tap on 제출 must not wipe the explanation away
    if (done && t.now() - v.at < 350) return;
    t.give(a);
  };
  const go = () => give(done ? 'next' : 'submit');
  const choose = (f: 1 | 2) => {
    // the second half of a double tap on 다시 해 보기 lands on a fence
    if (v?.again && v.clicks === CLICKS && t.now() - v.at < 350) return;
    setActive(f);
  };
  useKeys({ Slash: () => choose(1), Backslash: () => choose(2), Enter: go });
  if (!v) return null;

  const { p, fences, clicks, verdict, answer, peek } = v;
  const placed = countFences(fences);
  const live = !v.sent && clicks > 0;

  return (
    <>
      <Board className="gm-pa-board">
        <div className="gm-pa-info num">
          <span>
            최소 <b>{p.min}</b>
          </span>
          <span>
            놓은 <b>{placed}</b>
          </span>
          <span className={clicks <= LOW ? 'low' : ''}>
            남은 클릭 <b>{clicks}</b>
          </span>
        </div>
        <div className="gm-pa-room">
          <div className={`gm-pa-field ${v.sent && !verdict ? 'sent' : ''}`}>
            <FieldPic pairs={p.pairs} fences={peek ? answer! : fences} ways={!!verdict} marked={peek ? differing(answer!, fences) : undefined} ghost={ghost} />
            {/* a pause ends a touch that was under way */}
            <Cells key={`${v.nth} ${paused}`} fences={fences} active={active} clicks={clicks} live={live} onGhost={setGhost} onChange={give} />
          </div>
        </div>
        <p className="gm-pa-say" role="status">
          {say(v)}
        </p>
      </Board>
      <div className="gm-pad gm-pa-pad">
        {done ? (
          <>
            <Tap look={peek ? 'on' : undefined} onTap={() => give('peek')}>
              {peek ? '내 울타리 보기' : '정답 보기'}
            </Tap>
            <Tap onTap={() => give('again')}>다시 해 보기</Tap>
          </>
        ) : (
          ([1, 2] as const).map((f) => (
            <Tap key={f} look={active === f ? 'on' : undefined} onTap={() => choose(f)} aria-label={f === 1 ? '╱ 울타리' : '╲ 울타리'} aria-pressed={active === f}>
              <FenceIcon fence={f} />
            </Tap>
          ))
        )}
        <Tap className="gm-pa-go" disabled={!v.sent && !placed && !!clicks} onTap={go}>
          {done ? '다음' : '제출'}
        </Tap>
      </div>
    </>
  );
}

function say({ p, fences, clicks, verdict, peek, again, sent }: View): string {
  if (peek) return '칠한 칸이 내 울타리와 달라요';
  switch (verdict) {
    case 'best':
      return `울타리 ${p.min}개, 가장 적게 놓았어요`;
    case 'more':
      return `모두 도착했어요. ${p.min}개로도 돼요`;
    case 'wrong': {
      const lost = p.pairs.flatMap((pair, i) => (arrives(fences, pair) ? [] : [WHO[i]]));
      return lost.length === 1 ? `${lost[0]}가 다른 곳으로 나갔어요` : `${lost.join(', ')}가 집을 못 찾았어요`;
    }
    default:
      return sent ? '제출했어요' : !clicks ? '이제 제출만 할 수 있어요' : again && clicks === CLICKS ? '점수와 상관없이 다시 해 봐요' : '';
  }
}

/** Missed puzzles, then those with too many fences: mine and an answer side by side. */
function Missed({ trials }: { trials: Trial[] }) {
  const list = [...trials.filter((x) => x.verdict === 'wrong'), ...trials.filter((x) => x.verdict === 'more')];
  if (!list.length) return <p className="center muted">{trials.length ? '모두 가장 적은 울타리로 풀었어요.' : '푼 문제가 없어요.'}</p>;
  return (
    <ul className="gm-pa-missed">
      {list.map(({ p, fences, verdict }, i) => {
        const answer = closest(p.answers, fences);
        return (
          <li key={i}>
            <figure>
              <FieldPic pairs={p.pairs} fences={fences} ways label="내 울타리" />
              <figcaption className={verdict === 'wrong' ? 'bad' : ''}>{verdict === 'wrong' ? '내 답 · 틀렸어요' : `내 답 · ${countFences(fences)}개`}</figcaption>
            </figure>
            <figure>
              <FieldPic pairs={p.pairs} fences={answer} ways marked={differing(answer, fences)} label="정답" />
              <figcaption className="ok">정답 · {p.min}개</figcaption>
            </figure>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------- how it works
const put = (...list: [cell: number, fence: Fence][]): Fences => list.reduce((f, [cell, x]) => f.with(cell, x), noFences());
const Show = ({ pairs, fences, text }: { pairs: Pair[]; fences: Fences; text: string }) => (
  <figure>
    <FieldPic pairs={pairs} fences={fences} ways label={text} />
    <figcaption>{text}</figcaption>
  </figure>
);

const Guide = () => (
  <>
    <p>햄스터는 화살표 쪽으로 곧장 달려요. 울타리에 닿으면 꺾여요. 저마다 색과 모양이 같은 집으로 나가게 만들어요.</p>
    <div className="gm-pa-guide">
      <Show pairs={[[17, 2]]} fences={put([12, 1])} text="╱ 에 닿으면 위로" />
      <Show pairs={[[17, 12]]} fences={put([12, 2])} text="╲ 에 닿으면 아래로" />
    </div>
    <p>울타리는 양쪽에서 다 꺾여요. 하나를 둘이 같이 쓰면 울타리를 아낄 수 있어요.</p>
    <div className="gm-pa-guide">
      <Show pairs={[[17, 2], [7, 12]]} fences={put([12, 1])} text="울타리 1개로 둘 다 도착" />
    </div>
    <p>╱ 나 ╲ 를 고르고 칸을 눌러 놓아요. 칸 안에서 비스듬히 그어도 돼요. 놓은 울타리를 누르면 없어져요.</p>
    <p>놓기와 없애기를 더해 한 문제에 20번까지 할 수 있어요. 가장 적은 수로 풀면 1점, 더 쓰면 0.5점이에요.</p>
  </>
);

const game: GameModule = {
  options: [
    { key: 'level', label: '난이도', start: 'easy', choices: [{ value: 'easy', label: '쉽게' }, { value: 'normal', label: '보통' }, { value: 'hard', label: '어렵게' }], hint: '쉽게는 둘만 나와요. 보통은 실전처럼 점점 어려워져요.' },
    { key: 'time', label: '시간', start: 'free', choices: [{ value: 'free', label: '제한 없음' }, { value: '3', label: '3분' }, { value: '5', label: '5분' }], hint: `제한 없음은 ${CALM}문제를 풀면 끝나요.` },
  ],
  variant: (o, mode) => (mode === 'real' ? '실전' : `${LEVEL[o.level as Level]} · ${o.time === 'free' ? `${CALM}문제` : `${o.time}분`}`),
  Guide,
  tips: [
    '놓기 전에 하나씩 손가락으로 따라가요. 들어온 줄과 나갈 줄이 만나는 칸이 울타리 자리예요.',
    '옆면으로 나가면 한 번, 맞은편이나 들어온 쪽으로 나가면 두 번 꺾여요.',
    '꺾는 횟수보다 최소 개수가 적으면, 울타리 하나를 둘이 같이 쓰는 문제예요.',
    '울타리를 놓을 때마다 다른 햄스터의 길도 다시 봐요. 새 울타리가 막을 수 있어요.',
    '한 문제에 1분을 넘기지 않아요. 조금 더 쓴 답도 0.5점이에요.',
  ],
  source: '5분, 한 문제에 클릭 20번은 공개된 안내를 따랐어요. 최대 48문제는 응시 후기로 알려진 숫자예요. 문제는 이 앱에서 만들었고, 0.5점은 이 앱의 규칙이에요.',
  Play,
};
export default game;
