// 고양이 술래잡기: hamsters show for a moment, then cats. Was one hiding where the red and the blue cat stand, and how sure?
import { useState, type ReactNode } from 'react';
import type { GameModule, PlayProps, PlayReport } from '../types';
import { useScript } from '../stage';
import { Board, HALF_FRAME, oneOf, Pad, paint, percent, tally, Tap, useKeys } from '../kit';
import { sfx } from '../../lib/sfx';
import { Icon } from '../../components/Icon';
import { CatFace, HamFace } from '../art';
import { Field } from './Field';
import { amounts, certainty, goodSense, isBehind, isRight, makeBoard, saysFound, sureness, tooSure, type Amount, type CatBoard, type Judged, type Reply, type Sure } from './board';
import './cats.css';

const EMPTY = 1000;
const GAP = 700;
const CATS = 330;
const MARKED = 1670;
const NOTICE = 1000;
const REAL = { show: 550, judge: 3000 };
const COLOR = { red: '빨강', blue: '파랑' } as const;
const SURE: Record<Sure, string> = { 4: '아주 확실', 3: '확실', 2: '조금 확실', 1: '잘 모름' };
const ROWS: Sure[] = [4, 3, 2, 1];
/** one row as in the test: from sure that it was missed to sure that it was found */
const SCALE: Reply[] = ['n4', 'n3', 'n2', 'n1', 'y1', 'y2', 'y3', 'y4'];

type Phase = 'empty' | 'hams' | 'cats' | 'marked' | 'judge' | 'truth';
interface View {
  phase: Phase;
  board: CatBoard;
  /** judge: which cat is asked for, and what was answered; null = time over */
  color: 'red' | 'blue';
  reply?: Reply | null;
  /** truth: both judgements */
  judged?: Judged[];
}
interface Question {
  board: CatBoard;
  judged: Judged[];
}

function report(questions: Question[]): PlayReport {
  const all = questions.flatMap((q) => q.judged);
  const ok = all.filter(isRight).length;
  const parts = {
    ...tally(all, (j) => (j.hams <= 8 ? '적을 때' : '많을 때'), isRight, ['적을 때', '많을 때']),
    ...tally(all, (j) => COLOR[j.color], isRight),
  };
  const late = all.filter((j) => !j.reply).length;
  const { sure, unsure, gain } = certainty(all);
  const over = tooSure(all);
  const good = goodSense(all);
  const behind = (a: string, b: string) => isBehind(parts[a], parts[b]);
  const facts = [];
  if (gain !== undefined) facts.push({ label: '확신 점검', value: `${gain > 0 ? '+' : gain < 0 ? '−' : ''}${Math.abs(gain)}점` });
  // always the same certainty: nothing to compare, but still worth knowing
  else if (sure[1] >= 2) facts.push({ label: '확실하다고 한 답', value: `${sure[0]} / ${sure[1]} 맞음` });
  else if (unsure[1] >= 2) facts.push({ label: '덜 확실하다고 한 답', value: `${unsure[0]} / ${unsure[1]} 맞음` });
  if (late) facts.push({ label: '시간 초과', value: `${late}번` });

  let advice: string | undefined;
  if (!all.length) advice = undefined;
  else if (late > all.length / 5) advice = '시간이 지난 답이 많았어요. 느낌뿐이면 잘 모름이라도 눌러요. 그래도 절반은 맞아요.';
  else if (over) advice = over;
  else if (behind('많을 때', '적을 때')) advice = '많이 나올 때 어려웠어요. 햄스터 대신 비어 있는 곳을 기억해 보세요.';
  else if (behind('적을 때', '많을 때')) advice = '적게 나올 때 더 놓쳤어요. 햄스터를 이어서 한 모양으로 기억해 보세요.';
  else if (behind('파랑', '빨강')) advice = '파랑에서 더 틀렸어요. 색이 나오면 ‘빨강 있음, 파랑 없음’처럼 말로 정해 두세요.';
  else if (good) advice = good;
  else if (ok / all.length >= 0.9) advice = '자리를 잘 기억했어요.';
  else if (gain !== undefined && gain < 15) advice = '확신과 정답이 따로 놀았어요. 본 자리와 느낌으로 고른 자리를 나눠서 답해 보세요.';
  else if (ok / all.length >= 0.8) advice = '자리를 잘 기억하고 있어요.';
  else advice = '햄스터를 하나씩 세지 말고, 두세 덩어리로 묶어서 봐요.';

  return { score: percent(ok, all.length), ok, n: all.length, parts, facts, advice, review: <Review questions={questions} /> };
}

function Play({ t, mode, opts, onDone }: PlayProps) {
  const real = mode === 'real';
  const [v, setV] = useState<View>(() => ({ phase: 'empty', board: makeBoard(4), color: 'red' }));

  useScript(
    t,
    async () => {
      const show = real ? REAL.show : Number(opts.show);
      const judge = real || show < 1500 ? REAL.judge : 5000;
      const plan = real ? amounts('real', 20) : amounts(opts.amount as Amount, Number(opts.n));
      const questions: Question[] = [];
      t.partial = () => report(questions);
      let right = 0;
      const put = (view: View) => paint(() => setV(view));
      const stay = (ms: number) => t.wait(ms - HALF_FRAME);

      t.hud({ step: 0, of: plan.length, right: real ? undefined : 0 });
      await t.countdown('햄스터가 나온 자리를 기억해요');

      for (const [i, count] of plan.entries()) {
        const q = await t.trial<Question>(async () => {
          // after a break a new board: this one was seen already
          const board = makeBoard(count);
          const judged: Judged[] = [];
          t.hud({ step: i + 1, endsAt: undefined });
          await put({ phase: 'empty', board, color: 'red' });
          await stay(EMPTY);
          await put({ phase: 'hams', board, color: 'red' });
          await stay(show);
          await put({ phase: 'empty', board, color: 'red' });
          await stay(GAP);
          await put({ phase: 'cats', board, color: 'red' });
          await stay(CATS);
          await put({ phase: 'marked', board, color: 'red' });
          await stay(MARKED);
          for (const color of ['red', 'blue'] as const) {
            const found = board.hams.includes(board[color]);
            const sure = oneOf(Math.random, ROWS);
            await put({ phase: 'judge', board, color });
            t.hud({ endsAt: t.now() + judge, total: judge });
            t.key = `${found ? 'y' : 'n'}${sure}`;
            t.wrong = `${found ? 'n' : 'y'}${sure}`;
            const a = await t.answer<Reply>(judge);
            t.hud({ endsAt: undefined });
            judged.push({ hams: count, color, found, reply: a?.value });
            setV({ phase: 'judge', board, color, reply: a?.value ?? null });
            if (color === 'red') await t.wait(NOTICE);
          }
          return { board, judged };
        });
        questions.push(q);
        const good = q.judged.filter(isRight).length;
        await t.trial(() => t.wait(real ? NOTICE : 350));
        if (real) continue;
        right += good;
        t.hud({ right });
        if (good === 2) sfx.correct();
        else sfx.wrong();
        setV({ phase: 'truth', board: q.board, color: 'blue', judged: q.judged });
        t.key = 'next';
        t.wrong = undefined;
        await t.trial(
          async () => {
            await t.wait(300); // 다음 comes up where the thumb has just answered
            await t.answer(good === 2 ? 2700 : undefined);
          },
          { hold: good < 2 }, // after a break the solution is still there
        );
      }
      return report(questions);
    },
    onDone,
  );

  const give = (r: Reply) => void t.give(r);
  const next = () => void t.give('next');
  const asking = v.phase === 'judge' && v.reply === undefined;
  const truth = v.phase === 'truth';
  useKeys({
    ...Object.fromEntries(SCALE.map((r, i) => [`Digit${i + 1}`, () => asking && give(r)])),
    Space: () => truth && next(),
    Enter: () => truth && next(),
  });

  return (
    <div className="gm-ca" data-phase={v.phase === 'judge' ? 'judge' : truth ? 'truth' : 'show'}>
      <Board className="gm-ca-view">
        {v.phase === 'judge' ? (
          <>
            <div className="gm-ca-tile" data-mark={v.color}>
              <CatFace />
              <b>{COLOR[v.color]}</b>
            </div>
            <p className="gm-ca-say" role="status">
              {v.reply === undefined ? '여기에 햄스터가 있었나요?' : v.reply ? '답했어요' : '시간이 지났어요'}
            </p>
          </>
        ) : (
          <Field phase={v.phase} hams={v.board.hams} cats={v.board.cats} red={v.board.red} blue={v.board.blue} />
        )}
      </Board>
      {truth ? (
        <Pad cols={2} className="gm-ca-truth">
          {v.judged!.map((j) => (
            <Verdict key={j.color} j={j} />
          ))}
          <Tap className="gm-wide" onTap={next}>
            다음
          </Tap>
        </Pad>
      ) : (
        <Scale className="gm-pad">
          {(r) => (
            <Tap key={r} className={`gm-ca-${r}`} disabled={!asking} look={v.reply === r ? 'on' : undefined} onTap={() => give(r)} aria-label={`${sideName(r)}, ${SURE[sureness(r)]}`}>
              <Key r={r} />
            </Tap>
          )}
        </Scale>
      )}
    </div>
  );
}

const sideName = (r: Reply) => (saysFound(r) ? '찾았다' : '놓쳤다');

/** The eight degrees in one row: 놓쳤다 on the left, 찾았다 on the right, the sure ones outside. */
function Scale({ children, className = '' }: { children: (r: Reply) => ReactNode; className?: string }) {
  return (
    <div className={`gm-ca-pad ${className}`}>
      {[SCALE.slice(0, 4), SCALE.slice(4)].map((side) => (
        <div key={side[0]} className="gm-ca-side">
          <div className="gm-ca-head">
            <i>{saysFound(side[0]) && <HamFace />}</i>
            {sideName(side[0])}
          </div>
          <div className="gm-ca-keys">{side.map(children)}</div>
        </div>
      ))}
    </div>
  );
}

const Key = ({ r }: { r: Reply }) => (
  <>
    <i className="gm-ca-knob" />
    <span>{SURE[sureness(r)].replace(' ', '\n')}</span>
  </>
);

const Verdict = ({ j }: { j: Judged }) => (
  <div className="gm-ca-verdict" data-ok={isRight(j)}>
    <span>
      <i className="gm-ca-dot" data-mark={j.color} />
      {j.found ? '있었어요' : '없었어요'}
    </span>
    <b>
      <Icon name={isRight(j) ? 'check' : 'x'} size={18} />
      {isRight(j) ? '맞았어요' : j.reply ? '틀렸어요' : '답이 없어요'}
    </b>
  </div>
);

/** The boards of the questions with a mistake, as they really were. */
function Review({ questions }: { questions: Question[] }) {
  const missed = questions.filter((q) => !q.judged.every(isRight));
  if (!missed.length) return <p className="center">모두 맞았어요.</p>;
  return (
    <>
      <p className="small muted">틀린 문제에서 햄스터가 있던 자리예요.</p>
      <ul className="gm-ca-review">
        {missed.map((q, i) => (
          <li key={i}>
            <Field phase="truth" {...q.board} />
            {q.judged.map((j) => (
              <div key={j.color} className="gm-ca-line" data-ok={isRight(j)}>
                <i className="gm-ca-dot" data-mark={j.color} />
                <Icon name={isRight(j) ? 'check' : 'x'} size={16} />
                <span>{j.reply ? `${saysFound(j.reply) ? '찾았다' : '놓쳤다'} · ${SURE[sureness(j.reply)]}` : '답 없음'}</span>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </>
  );
}

const PIC = { hams: [1, 6, 8, 14], cats: [3, 6, 9, 12], red: 6, blue: 9, side: 4 };
const Guide = () => (
  <>
    <p>햄스터가 잠깐 나왔다 숨고, 고양이가 나타나요. 빨강과 파랑 고양이가 선 자리에 햄스터가 있었는지 답해요.</p>
    <div className="gm-ca-guide">
      <figure>
        <Field phase="hams" {...PIC} />
        <figcaption>① 햄스터 자리를 기억해요</figcaption>
      </figure>
      <figure>
        <Field phase="marked" {...PIC} />
        <figcaption>② 빨강과 파랑 자리를 봐요</figcaption>
      </figure>
      <figure>
        <Field phase="truth" {...PIC} />
        <figcaption>③ 빨강은 찾았다, 파랑은 놓쳤다</figcaption>
      </figure>
    </div>
    <p>빨강을 먼저, 다음에 파랑을 답해요. 바깥쪽일수록 확실하다는 뜻이에요.</p>
    <div aria-hidden>
      <Scale className="gm-ca-sample">
        {(r) => (
          <span key={r} className={`gm-tap gm-ca-${r}`}>
            <Key r={r} />
          </span>
        )}
      </Scale>
    </div>
    <p>점수는 찾았다와 놓쳤다가 맞았는지만 봐요. 끝나면 확실하다고 한 답이 덜 확실한 답보다 얼마나 더 맞았는지 ‘확신 점검’으로 알려 드려요.</p>
  </>
);

const game: GameModule = {
  options: [
    {
      key: 'show',
      label: '보여 주는 시간',
      start: '1500',
      choices: [{ value: '1500', label: '1.5초' }, { value: '1000', label: '1초' }, { value: '550', label: '0.55초 (실전)' }],
      hint: '1.5초를 고르면 답할 시간도 3초가 아니라 5초예요.',
    },
    { key: 'amount', label: '햄스터 수', start: 'few', choices: [{ value: 'few', label: '적게' }, { value: 'many', label: '많이' }, { value: 'real', label: '실전처럼' }] },
    { key: 'n', label: '문제 수', start: '5', choices: [{ value: '5', label: '5' }, { value: '10', label: '10' }, { value: '20', label: '20' }], hint: '한 문제에 빨강과 파랑, 두 번 답해요.' },
  ],
  variant: (o, mode) => (mode === 'real' ? '실전' : `${{ few: '적게', many: '많이', real: '실전처럼' }[o.amount]} · ${{ 1500: '1.5초', 1000: '1초', 550: '0.55초' }[o.show]} · ${o.n}문제`),
  Guide,
  tips: [
    '적게 나오면 햄스터를 이어서 한 모양으로, 또는 두세 덩어리로 기억해요.',
    '많이 나오면 반대로 비어 있는 곳을 기억해요.',
    '고양이는 색이 나올 때까지 보지 않아도 돼요.',
    '색이 나오면 바로 ‘빨강 있음, 파랑 없음’처럼 말로 정해 둬요.',
    '느낌뿐일 때는 가운데 쪽 답을 골라요. 늘 아주 확실만 누르면 확신 점검을 할 수 없어요.',
  ],
  source: '36칸, 20문제, 확신까지 답하는 방식은 공개된 안내를 따랐어요. 0.55초와 다른 시간은 응시 후기로 알려진 숫자이고, 1초라는 후기도 있어요.',
  Play,
};
export default game;
