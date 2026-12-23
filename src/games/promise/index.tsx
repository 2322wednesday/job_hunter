// 약속 정하기: three friends show what they like, one after another. Which one do all three share? (Bus: which one did nobody show?)
import { useCallback, useState } from 'react';
import type { GameModule, PlayProps, PlayReport } from '../types';
import { useScript } from '../stage';
import { HALF_FRAME, median, paint, percent, tally, Tap, useKeys } from '../kit';
import { sfx } from '../../lib/sfx';
import { advise, isRight, type Trial } from './advice';
import { FRIENDS } from './friends';
import { isHard, KINDS, makeAsk, type Ask, type Kind } from './questions';
import { Item, labelOf, Sheet } from './Sheet';
import './promise.css';

const EMPTY = 200;
const GAP = 450;
const REAL = { show: 1000, answer: 3000, n: 10 };
const NAME: Record<Kind, string> = { day: '요일', place: '장소', menu: '메뉴', bus: '버스' };
const START: Record<Kind, string> = {
  day: '셋 다 고른 요일을 찾아요',
  place: '셋 다 고른 장소를 찾아요',
  menu: '셋 다 고른 메뉴를 찾아요',
  bus: '버스는 반대예요\n아무도 안 보여 준 번호를 찾아요',
};
const WHAT: Record<Kind, string> = { day: '셋 다 고른 요일은?', place: '셋 다 고른 장소는?', menu: '셋 다 고른 메뉴는?', bus: '아무도 안 보여 준 버스는?' };

interface View {
  ask: Ask;
  phase: 'list' | 'blank' | 'ask' | 'done';
  who: number;
  given?: number;
}

function report(trials: Trial[]): PlayReport {
  const right = trials.filter(isRight);
  const parts = tally(trials, (x) => NAME[x.ask.kind], isRight);
  const late = trials.filter((x) => x.given === undefined).length;
  return {
    score: percent(right.length, trials.length),
    ok: right.length,
    n: trials.length,
    rt: median(right.map((x) => x.rt!)),
    parts,
    facts: late ? [{ label: '시간 초과', value: `${late}번` }] : [],
    advice: advise(trials),
    review: <Review trials={trials} />,
  };
}

function Play({ t, mode, opts, onDone }: PlayProps) {
  const real = mode === 'real';
  const rounds: readonly Kind[] = real || opts.round === 'all' ? KINDS : [opts.round as Kind];
  const [v, setV] = useState<View>(() => ({ ask: makeAsk(rounds[0], false), phase: 'blank', who: 0 }));

  useScript(
    t,
    async () => {
      const show = real ? REAL.show : Number(opts.show);
      const limit = real || show <= REAL.show ? REAL.answer : 5000;
      const n = real ? REAL.n : Number(opts.n);
      const trials: Trial[] = [];
      t.partial = () => report(trials);
      let right = 0;
      const put = (view: View) => paint(() => setV(view));
      const stay = (ms: number) => t.wait(ms - HALF_FRAME);

      for (const [r, kind] of rounds.entries()) {
        let last: number | undefined;
        setV({ ask: makeAsk(kind, false), phase: 'blank', who: 0 });
        t.hud({ label: rounds.length > 1 ? `${r + 1}라운드 · ${NAME[kind]}` : NAME[kind], step: 0, of: n, right: real ? undefined : right, endsAt: undefined });
        await t.countdown(START[kind]);

        for (let i = 0; i < n; i++) {
          const hard = isHard(i);
          const x = await t.trial<Trial>(async () => {
            // after a break a new question: the friends of this one were seen already
            const ask = makeAsk(kind, hard, last);
            t.hud({ step: i + 1, endsAt: undefined });
            await put({ ask, phase: 'blank', who: 0 });
            await stay(EMPTY);
            for (const who of FRIENDS.keys()) {
              await put({ ask, phase: 'list', who });
              await stay(show);
              await put({ ask, phase: 'blank', who });
              await stay(GAP);
            }
            await put({ ask, phase: 'ask', who: 2 });
            t.hud({ endsAt: t.now() + limit, total: limit });
            t.key = ask.answer;
            t.wrong = ask.options.find((o) => o !== ask.answer);
            const a = await t.answer<number>(limit);
            t.hud({ endsAt: undefined });
            return { ask, hard, given: a?.value, rt: a?.rt };
          });
          last = x.ask.answer;
          trials.push(x);
          const ok = isRight(x);
          if (ok && !real) t.hud({ right: ++right });
          setV({ ask: x.ask, phase: 'done', who: 2, given: x.given });
          if (!real) (ok ? sfx.correct : sfx.wrong)();
          t.key = 'next';
          t.wrong = undefined;
          if (real) await t.trial(() => t.wait(x.given === undefined ? 1300 : 700));
          else if (ok) await t.trial(() => t.wait(1000));
          else await t.trial(async () => void (await t.answer()), { hold: true }); // the solution stays until 다음
        }
      }
      return report(trials);
    },
    onDone,
  );

  const { ask, phase, who, given } = v;
  const { kind } = ask;
  const solve = phase === 'done' && !real;
  const ok = given === ask.answer;
  const onTap = useCallback((x: number) => void t.give(x), [t]);
  const next = () => void t.give('next');
  useKeys({
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`Digit${i + 1}`, () => phase === 'ask' && kind !== 'place' && i < ask.options.length && onTap(ask.options[i])])),
    Space: () => solve && !ok && next(),
    Enter: () => solve && !ok && next(),
  });
  const { name, Face } = FRIENDS[who];

  return (
    <div className="gm-pr">
      <div className="gm-pr-top">
        {phase === 'list' || phase === 'blank' ? (
          <>
            <div className="gm-pr-face">{phase === 'list' && <Face />}</div>
            <div className="gm-pr-side">
              <b>{phase === 'list' && name}</b>
              <span className="gm-pr-dots">
                {FRIENDS.map((f, i) => (
                  <i key={f.name} className={i === who ? 'on' : ''} />
                ))}
              </span>
            </div>
          </>
        ) : (
          <p className="gm-pr-ask" role="status">
            {phase === 'ask' ? WHAT[kind] : given === undefined ? '시간이 지났어요' : real ? '답했어요' : ok ? '맞았어요' : '틀렸어요'}
            {solve && !ok && <small>정답은 {labelOf(kind, ask.answer)}</small>}
          </p>
        )}
      </div>
      <Sheet ask={ask} phase={phase} who={who} given={given} solve={solve} names={!real} onTap={onTap} />
      <div className="gm-pr-foot">
        {solve && !ok && (
          <Tap className="gm-pr-next" onTap={next}>
            다음
          </Tap>
        )}
      </div>
    </div>
  );
}

/** Wrong questions: who showed what, the right answer, mine. */
function Review({ trials }: { trials: Trial[] }) {
  const missed = trials.filter((x) => !isRight(x));
  if (!missed.length) return <p className="center">모두 맞았어요.</p>;
  return (
    <ul className="gm-pr-review">
      {missed.map((x, i) => (
        <li key={i}>
          <Lists ask={x.ask} />
          <p>
            정답 <b className="gm-pr-good">{labelOf(x.ask.kind, x.ask.answer)}</b>
            <span>{x.given === undefined ? '답 없음' : `내 답 ${labelOf(x.ask.kind, x.given)}`}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}

/** Three rows: a friend and what it showed; the common thing stands out. */
const Lists = ({ ask }: { ask: Ask }) => (
  <>
    {ask.lists.map((list, f) => {
      const { name, Face } = FRIENDS[f];
      return (
        <div key={name} className="gm-pr-row" data-kind={ask.kind}>
          <Face size={30} />
          {list.map((x) => (
            <span key={x} className={x === ask.answer ? 'on' : ''}>
              <Item kind={ask.kind} x={x} />
            </span>
          ))}
        </div>
      );
    })}
  </>
);

const DAY: Ask = { kind: 'day', lists: [[0, 2, 4], [2, 5, 1], [6, 4, 2]], options: [], answer: 2 };
const BUS: Ask = { kind: 'bus', lists: [[7, 52], [318], [24, 90]], options: [24, 7, 318, 95, 90], answer: 95 };
const Guide = () => (
  <>
    <p>세 친구가 차례로 고른 것을 잠깐씩 보여 줘요. 셋이 모두 고른 하나를 눌러요.</p>
    <div className="gm-pr-guide">
      <Lists ask={DAY} />
      <p>셋 다 고른 요일은 수요일이에요.</p>
    </div>
    <p>
      요일, 장소, 메뉴, 버스 순서로 나와요. <b>버스만 반대</b>예요. 아무도 보여 주지 않은 번호를 골라요.
    </p>
    <div className="gm-pr-guide">
      <Lists ask={BUS} />
      <div className="gm-pr-row gm-pr-pick" data-kind="bus">
        {BUS.options.map((x) => (
          <span key={x} className={x === BUS.answer ? 'on' : ''}>
            <Item kind="bus" x={x} />
          </span>
        ))}
      </div>
      <p>95번은 아무도 보여 주지 않았어요.</p>
    </div>
    <p>한 번 누르면 바로 답이 돼요. 여섯 번째 문제부터는 하나씩 더 나와요.</p>
  </>
);

const game: GameModule = {
  options: [
    {
      key: 'round',
      label: '라운드',
      start: 'day',
      choices: [{ value: 'all', label: '전체' }, ...KINDS.map((k) => ({ value: k, label: NAME[k] }))],
    },
    {
      key: 'show',
      label: '보여 주는 시간',
      start: '2000',
      choices: [{ value: '2000', label: '2초' }, { value: '1500', label: '1.5초' }, { value: '1000', label: '1초 (실전)' }],
      hint: '1초보다 길게 고르면 답할 시간도 3초가 아니라 5초예요.',
    },
    {
      key: 'n',
      label: '문제 수',
      start: '5',
      choices: [{ value: '5', label: '5' }, { value: '10', label: '10' }],
      hint: '라운드마다 이만큼 나와요. 여섯 번째 문제부터는 하나씩 더 보여 줘요.',
    },
  ],
  variant: (o, mode) => (mode === 'real' ? '실전' : `${o.round === 'all' ? '전체' : NAME[o.round as Kind]} · ${Number(o.show) / 1000}초 · ${o.n}문제`),
  Guide,
  tips: [
    '세 목록을 다 외우지 않아도 돼요. 둘째 친구부터는 겹치는 것만 남겨요.',
    '요일은 화면 순서 말고 월화수 순서로 바꿔서 기억해요.',
    '장소는 건물 이름보다 ‘왼쪽 위의 오른쪽 아래’처럼 자리로 기억해요.',
    '메뉴는 색이 비슷한 음식이 섞여 나와요. 색 말고 이름으로 기억해요.',
    '버스는 본 번호를 이어 부르다가 낯선 번호를 찾아요. 숫자 하나하나가 아니라 번호 전체를 비교해요.',
  ],
  source: '네 라운드와 3개에서 4개로 늘어나는 방식은 공개된 안내를 따랐어요. 1초씩 보여 주고 3초 안에 답하는 시간은 응시 후기로 알려진 숫자예요.',
  Play,
};
export default game;
