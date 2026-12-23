// 마법약 만들기: four cards, some of them lit. Which potion does this mix usually give?
import { useState } from 'react';
import type { GameModule, PlayProps, PlayReport } from '../types';
import { useScript } from '../stage';
import { median, Pad, percent, tally, Tap, useKeys } from '../kit';
import { book, count, leader, lit, makeCourse, other, rare, REAL, sheets, shown, summary, type Course, type Potion, type Setup, type Sheet, type Trial } from './mixes';
import { Bottle, Mini, Pips, POTION, Thing } from './pictures';
import './potion.css';

const LATE = 1000;
/** how long there is to answer, and how long the result stays */
const PACE = { real: { answer: 3000, result: 1100 }, practice: { answer: 5000, result: 1800 } };
const COLOR: Record<Potion, string> = { blue: '파랑', red: '빨강' };
const both = (rs: Potion[]): string => `파랑 ${count(rs, 'blue')} · 빨강 ${count(rs, 'red')}`;
const LIT = ['', '하나 켜짐', '둘 켜짐', '셋 켜짐'];

const setupOf = (opts: Record<string, string>): Setup => ({ kinds: opts.kinds === '14' ? 14 : 6, odd: opts.odd === 'some', n: Number(opts.n) });

function report(course: Course, trials: Trial[]): PlayReport {
  const { ok, n, score, hits, late } = summary(trials);
  const right = (x: Trial) => x.given === x.best;
  const judged = trials.flatMap((x, i) => (x.judged ? [{ ...x, i }] : []));
  const parts = { ...tally(judged, (x) => LIT[lit(x.mix)], right, LIT), ...tally(judged, (x) => (x.i < course.order.length / 2 ? '앞 절반' : '뒤 절반'), right, ['앞 절반', '뒤 절반']) };
  const wrong = judged.filter((x) => !right(x));
  // wrong choices straight after a rare result of the same mix
  const swayed = wrong.filter((x) => shown(trials.slice(0, x.i), x.mix).at(-1) === other(x.best!)).length;
  // still the colour that came first, though the other one has overtaken it
  const stuck = wrong.filter((x) => shown(trials, x.mix)[0] === other(x.best!)).length;
  const share = (k: string) => (parts[k]?.[1] >= 3 ? parts[k][0] / parts[k][1] : undefined);
  const [one, two] = [share('앞 절반'), share('뒤 절반')];
  const three = share('셋 켜짐');
  return {
    score,
    ok,
    n,
    answered: trials.filter((x) => x.given).length,
    okLabel: '잘 고름',
    rt: median(trials.flatMap((x) => x.rt ?? [])),
    parts,
    facts: [
      { label: '실제로 맞은 비율', value: `${percent(hits, trials.length)}%` },
      ...(late ? [{ label: '시간 초과', value: `${late}번` }] : []),
    ],
    advice: !n
      ? '같은 조합이 다시 나온 문제부터 점수로 세요. 다음에는 조금 더 오래 해 보세요.'
      : late >= Math.max(2, trials.length / 12)
        ? '시간이 지나면 결과를 볼 수 없어요. 모르겠으면 아무 색이나 눌러서 결과를 봐 두세요.'
        : swayed >= 3 && swayed >= wrong.length / 2
          ? '드문 결과가 한 번 나온 뒤에 색을 바꾼 적이 많았어요. 그때까지 더 자주 나온 색을 그대로 골라 보세요.'
          : stuck >= 3 && stuck >= wrong.length / 2
            ? '처음 나온 색을 끝까지 믿은 조합이 있었어요. 첫 결과가 드문 결과일 때도 있으니, 다른 색이 더 자주 나오면 바꿔 보세요.'
            : three !== undefined && three < 0.75
              ? '이 앱에서는 카드 세 장이 켜지면 늘 같은 약이 나와요. 한 번 본 색을 그대로 고르면 돼요.'
              : score >= 90
                ? '자주 나온 약을 잘 기억하고 골랐어요.'
                : one !== undefined && two !== undefined && two >= one + 0.15
                  ? '뒤로 갈수록 잘 골랐어요. 처음 나온 조합의 결과부터 기억해 두면 더 빨라져요.'
                  : '카드를 하나씩 보지 말고, 켜진 모양 전체를 한 장의 그림으로 기억해 보세요.',
    review: <Review list={sheets(course, trials)} />,
  };
}

interface View {
  mix: number;
  open: boolean;
  given?: Potion;
  result?: Potion;
  late?: boolean;
  /** 연습: all results of this mix so far, with the new one */
  sofar?: Potion[];
  /** 연습: what had come more often before, and whether the new result is an exception */
  best?: Potion;
  rare?: boolean;
}

function Play({ t, mode, opts, onDone }: PlayProps) {
  const real = mode === 'real';
  const [v, setV] = useState<View>({ mix: 0, open: false });

  useScript(
    t,
    async () => {
      const course = makeCourse(real ? REAL : setupOf(opts));
      const { order, results } = course;
      const pace = PACE[mode];
      const trials: Trial[] = [];
      const now = () => report(course, trials);
      t.partial = now;
      setV({ mix: 0, open: false });
      t.hud({ step: 0, of: order.length, endsAt: undefined });
      await t.countdown('이 조합에서 자주 나오는 약을 골라요');

      for (const [i, mix] of order.entries()) {
        const a = await t.trial(() => {
          const before = shown(trials, mix);
          t.hud({ step: i + 1, endsAt: t.now() + pace.answer, total: pace.answer });
          setV({ mix, open: true });
          t.key = leader(before) ?? results[mix][before.length];
          t.wrong = other(t.key as Potion);
          return t.answer<Potion>(pace.answer);
        });
        const trial = book(course, trials, a?.value, a?.rt);
        trials.push(trial);
        t.hud({ endsAt: undefined });
        setV({ mix, open: false, given: trial.given, result: trial.result, late: !a, ...(!real && a && { sofar: shown(trials, mix), best: trial.best, rare: rare(course, trial) }) });
        // cut off here: the result comes again after the break, the question does not
        await t.trial(() => t.wait(a ? pace.result : LATE));
      }
      return now();
    },
    onDone,
  );

  const give = (p: Potion) => void t.give(p);
  useKeys({ ArrowLeft: () => give('blue'), ArrowRight: () => give('red') });

  return (
    <div className="gm-po">
      <div className="gm-po-table">
        <div className="gm-po-cards" data-p={v.result}>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} data-on={!!(v.mix & (1 << i)) || undefined}>
              <Thing i={i} on={!!(v.mix & (1 << i))} />
            </div>
          ))}
        </div>
      </div>
      <div className="gm-po-out" data-p={v.result} role="status">
        {v.result && (
          <>
            <Bottle p={v.result} size={60} />
            <div>
              <b>
                {POTION[v.result]}
                {v.best && <Verdict given={v.given!} best={v.best} />}
              </b>
              {v.sofar && (
                <span className="gm-po-sofar">
                  {/* seven do not fit, and the last six alone can say the opposite of the verdict */}
                  {v.sofar.length === 1 ? '처음 나온 조합이에요' : v.sofar.length > 6 ? <span className="num">{both(v.sofar)}</span> : <Pips of={v.sofar} />}
                  {v.rare && '드문 결과예요'}
                </span>
              )}
            </div>
          </>
        )}
        {v.late && <b>시간이 지났어요</b>}
      </div>
      <Pad>
        {(['blue', 'red'] as const).map((p) => (
          <Tap key={p} className="gm-po-key" data-p={p} disabled={!v.open} look={v.given === p ? 'on' : undefined} onTap={() => give(p)}>
            <Bottle p={p} size={40} />
            {POTION[p]}
          </Tap>
        ))}
      </Pad>
    </div>
  );
}

/** The choice is judged by what was known before, not by the potion that came out: with an exception the two differ. */
const Verdict = ({ given, best }: { given: Potion; best: Potion }) => (
  <span className="gm-po-verdict" data-ok={given === best || undefined}>
    {given === best ? '잘 골랐어요' : `더 자주 나온 건 ${POTION[best]}`}
  </span>
);

// ---------------------------------------------------------------- 다시 보기
const GROUPS: { kind: Sheet['kind']; title: string; line?: string }[] = [
  { kind: 'missed', title: '놓친 조합' },
  { kind: 'found', title: '알아낸 조합' },
  { kind: 'unclear', title: '아직 알 수 없던 조합' },
  { kind: 'none', title: '정해진 색이 없던 조합', line: '두 색이 두세 번씩 번갈아 나오는 조합이라 점수에서 뺐어요.' },
];

function Review({ list }: { list: Sheet[] }) {
  return (
    <div className="gm-po-review">
      <p className="small muted">나온 순서대로예요. ‘잘 고름’은 더 자주 나온 색을 고른 횟수예요.</p>
      {GROUPS.map(({ kind, title, line }) => {
        const mine = list.filter((x) => x.kind === kind);
        if (!mine.length) return null;
        return (
          <section key={kind}>
            <h3 className="h3">
              {title} <span className="num">{mine.length}</span>
            </h3>
            {line && <p className="small muted">{line}</p>}
            <ul>
              {mine.map((x) => (
                <Row key={x.mix} x={x} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Row({ x }: { x: Sheet }) {
  const top = x.usual;
  return (
    <li data-kind={x.kind}>
      <Mini mix={x.mix} size={60} />
      <div>
        <Pips of={x.results} />
        <span className="num small muted">
          {x.results.length ? both(x.results) : '결과를 못 봤어요'}
          {x.n > 0 && (
            <b>
              {' '}
              · 잘 고름 {x.ok}/{x.n}
            </b>
          )}
        </span>
      </div>
      {top && (
        <span className="gm-po-top">
          <Bottle p={top} size={36} />
          {COLOR[top]}
        </span>
      )}
    </li>
  );
}

// ---------------------------------------------------------------- 하는 방법
const Makes = ({ mix, p }: { mix: number; p: Potion }) => (
  <div className="gm-po-makes">
    <Mini mix={mix} size={76} />
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
      <path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    <Bottle p={p} size={52} />
  </div>
);

const game: GameModule = {
  options: [
    { key: 'kinds', label: '섞는 가짓수', start: '6', choices: [{ value: '6', label: '6가지' }, { value: '14', label: '14가지 (실전)' }] },
    { key: 'odd', label: '예외', start: 'none', choices: [{ value: 'none', label: '없음' }, { value: 'some', label: '가끔 (실전)' }], hint: '가끔은 평소와 다른 약이 나와요' },
    { key: 'n', label: '문제 수', start: '30', choices: [{ value: '30', label: '30' }, { value: '60', label: '60' }, { value: '100', label: '100' }] },
  ],
  variant: (o, mode) => (mode === 'real' ? '실전' : `${o.kinds === '14' ? '14' : '6'}가지 · ${o.odd === 'some' ? '예외 가끔' : '예외 없음'} · ${o.n}문제`),
  Guide: () => (
    <>
      <p>재료 카드 네 장 가운데 몇 장이 켜져요. 이 조합으로 만들면 어떤 약이 나올지 골라요.</p>
      <figure className="gm-po-guide">
        <Makes mix={0b0011} p="blue" />
        <figcaption>고르면 진짜 결과가 바로 나와요. 처음에는 찍고, 결과를 기억해요.</figcaption>
      </figure>
      <figure className="gm-po-guide">
        <Makes mix={0b0111} p="red" />
        <figcaption>카드가 한 장만 달라도 다른 조합이에요. 색도 따로 기억해요.</figcaption>
      </figure>
      <figure className="gm-po-guide">
        <div className="gm-po-makes">
          <Mini mix={0b0011} size={76} />
          <Pips of={['blue', 'blue', 'red', 'blue', 'blue']} />
        </div>
        <figcaption>같은 조합에서 가끔 다른 약도 나와요. 더 자주 나온 색을 계속 골라요.</figcaption>
      </figure>
      <p>실전에서는 3초 안에 골라요. 조합마다 자주 나오는 약은 할 때마다 새로 정해져요. 점수는 그때까지 더 자주 나온 약을 고른 비율이에요. 운으로 빗나간 건 점수를 깎지 않아요.</p>
    </>
  ),
  tips: [
    '카드를 한 장씩 따지지 말고, 켜진 자리 전체를 그림 한 장으로 기억해요.',
    '더 자주 나온 색을 계속 골라요. 한 번 다르게 나왔다고 바꾸지 않아요.',
    '첫 결과가 드문 결과일 때도 있어요. 두세 번 보고 더 많이 나온 색으로 정해요.',
    '이 앱에서는 세 장이 켜진 조합이 늘 같은 약을 내요. 한 번만 보면 돼요.',
    '몰라도 꼭 눌러요. 시간이 지나면 결과도 볼 수 없어요.',
  ],
  source: '카드 네 장, 14가지 조합, 100문제는 공개된 안내를 따랐어요. 시간은 응시 후기로 알려진 숫자이고, 예외가 나오는 정도와 점수 계산은 공개되지 않아 연습 사이트들의 방식을 참고해 정했어요.',
  Play,
};
export default game;
