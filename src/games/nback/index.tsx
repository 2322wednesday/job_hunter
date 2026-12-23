// 도형 순서 기억하기 (N-back): is this shape the same as two before, three before, or neither?
import { useState } from 'react';
import type { GameModule, PlayProps, PlayReport } from '../types';
import { useScript } from '../stage';
import { Board, int, median, Pad, percent, tally, Tap, useKeys } from '../kit';
import { sfx } from '../../lib/sfx';
import { makeBlock, type Answer } from './sequence';
import { EASY_SETS, SETS, ShapePic } from './shapes';
import './nback.css';

const NAME: Record<Answer, string> = { two: '2번째 전과 같음', three: '3번째 전과 같음', none: '다름' };
/** the buttons from left to right, as their keys lie in the real test: Space, ←, → */
const BUTTONS: readonly Answer[] = ['none', 'two', 'three'];
const LABEL: Record<Answer, string> = { none: '다름', two: '2', three: '3' };
/** after a mistake; round 1 compares with one shape only */
const say = (right: Answer, back: 2 | 3): string => (right === 'two' ? '2번째 전과 같았어요' : right === 'three' ? '3번째 전과 같았어요' : back === 2 ? '2번째 전과 달랐어요' : '둘 다 아니었어요');
/** how many shapes ago the same one came */
const BACK: Record<Answer, number> = { two: 2, three: 3, none: 0 };
const BLANK = 300;
const PACE: Record<string, number> = { free: Infinity, slow: 5000, real: 3000 };
/** 연습: a solution stays at least this long, also when the answer came in the last moment */
const SOLUTION = 1600;

interface Trial {
  shape: number;
  right?: Answer;
  given?: Answer;
  rt?: number;
}

interface View {
  back: 2 | 3;
  shape: number | null;
  /** memorise only */
  memo: boolean;
  given?: Answer;
  /** 연습: the right answer, once the question is over */
  right?: Answer;
  /** 연습: after a mistake the shapes it was about, this one last */
  row?: number[];
}

function report(set: number, trials: Trial[]): PlayReport {
  const asked = trials.filter((x) => x.right);
  const ok = asked.filter((x) => x.given === x.right);
  const parts = tally(asked, (x) => NAME[x.right!], (x) => x.given === x.right, [NAME.two, NAME.three, NAME.none]);
  const late = asked.filter((x) => !x.given).length;
  // a question without an answer says nothing about what was mixed up
  const weak = Object.entries(tally(asked.filter((x) => x.given), (x) => NAME[x.right!], (x) => x.given === x.right))
    .filter(([, [k, n]]) => n >= 3 && k / n < 0.7)
    .sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1])[0]?.[0];
  return {
    score: percent(ok.length, asked.length),
    ok: ok.length,
    n: asked.length,
    rt: median(ok.map((x) => x.rt!)),
    parts,
    facts: late ? [{ label: '시간 초과', value: `${late}번` }] : [],
    advice: !asked.length
      ? undefined
      : late > asked.length / 5
        ? '답이 늦은 문제가 많았어요. 헷갈리면 다름을 누르고 다음 도형부터 다시 기억해 보세요.'
        : weak
          ? `${weak === NAME.none ? '다른 도형인데 같다고 답한' : `‘${weak}’을 놓친`} 문제가 많았어요. 도형 이름을 속으로 이어 부르면 순서가 덜 섞여요.`
          : ok.length < asked.length * 0.8
            ? '도형마다 짧은 이름을 붙이고, 최근 두세 개를 속으로 이어 불러 보세요.'
            : '순서를 잘 따라갔어요.',
    review: <Strip set={set} trials={trials} />,
  };
}

function Play({ t, mode, opts, onDone }: PlayProps) {
  const real = mode === 'real';
  // shapes that are hard to name belong to the speed of the test
  const [set] = useState(() => int(Math.random, 0, real || opts.pace === 'real' ? SETS.length - 1 : EASY_SETS - 1));
  const [v, setV] = useState<View>({ back: 2, shape: null, memo: true });

  useScript(
    t,
    async () => {
      const pace = real ? PACE.real : PACE[opts.pace];
      const blocks = real ? [makeBlock(2, 23), makeBlock(3, 24)] : [makeBlock(opts.back === '3' ? 3 : 2, Number(opts.n))];
      const trials: Trial[] = [];
      t.partial = () => report(set, trials);
      let right = 0;

      for (const [r, block] of blocks.entries()) {
        const { back, shapes, answers } = block;
        setV({ back, shape: null, memo: true });
        t.hud({ label: real ? `${r + 1}라운드` : back === 2 ? '2번째 전' : '2·3번째 전', step: 0, of: shapes.length - back, right: real ? undefined : 0, endsAt: undefined });
        await t.countdown(back === 2 ? '2번째 전과 같으면 2를 눌러요' : '2번째 전과 같으면 2를,\n3번째 전과 같으면 3을 눌러요');

        const show = async (i: number) => {
          setV({ back, shape: shapes[i], memo: true });
          await t.wait(Number.isFinite(pace) ? pace : 2500);
          setV({ back, shape: null, memo: true });
          await t.wait(BLANK);
        };

        /** after a break the order is forgotten: the shapes before the next question come again */
        let lost = false;
        for (const [i, shape] of shapes.entries()) {
          const key = answers[i];
          const a = await t.trial(async (again) => {
            if (again || lost) for (let j = Math.max(0, i - back); j < i; j++) await show(j);
            lost = false;
            if (!key) return void (await show(i));
            t.hud({ step: i - back + 1, endsAt: Number.isFinite(pace) ? t.now() + pace : undefined, total: pace });
            setV({ back, shape, memo: false });
            t.key = key;
            t.wrong = key === 'none' ? 'two' : 'none';
            return t.answer<Answer>(pace);
          });
          // on the list at once: a break after the answer does not ask again
          trials.push(key ? { shape, right: key, given: a?.value, rt: a?.rt } : { shape });
          if (!key) continue;
          const ok = a?.value === key;
          if (!real) {
            if (ok) t.hud({ right: ++right });
            if (ok) sfx.correct();
            else sfx.wrong();
          }
          await t.trial(async (again) => {
            lost = again;
            setV({ back, shape, memo: false, given: a?.value, right: real ? undefined : key, row: real || ok ? undefined : shapes.slice(i - back, i + 1) });
            // the shape stays for its full time, as in the test
            const left = a && Number.isFinite(pace) ? pace - a.rt : 0;
            if (real) await t.wait(left);
            else await t.wait(Math.max(left, ok ? 600 : SOLUTION));
            t.hud({ endsAt: undefined });
            setV({ back, shape: null, memo: false });
            await t.wait(BLANK);
          });
        }
      }
      return report(set, trials);
    },
    onDone,
  );

  const give = (a: Answer) => void t.give(a);
  useKeys({ ArrowLeft: () => give('two'), ArrowRight: () => v.back === 3 && give('three'), Space: () => give('none') });
  const look = (a: Answer) => (v.right ? (a === v.right ? 'ok' : a === v.given ? 'bad' : 'dim') : v.given === a ? 'on' : undefined);
  const off = v.memo || v.shape === null || !!v.given || !!v.right;

  return (
    <>
      <Board>
        <div className="gm-nb-card" data-look={v.right ? (v.given === v.right ? 'ok' : 'bad') : undefined}>
          {v.shape !== null && <ShapePic set={set} i={v.shape} />}
        </div>
        <p className="gm-nb-say" role="status">
          {v.shape !== null && v.row && v.right && (
            <span className="gm-nb-row" aria-hidden>
              {v.row.map((s, i) => (
                <span key={i} className={i === v.back || i === v.back - BACK[v.right!] ? 'on' : ''}>
                  <ShapePic set={set} i={s} size={18} />
                </span>
              ))}
            </span>
          )}
          {v.shape === null ? '' : v.memo ? '기억해 두세요' : v.right ? (v.given === v.right ? '맞았어요' : say(v.right, v.back)) : v.given ? '답했어요' : ''}
        </p>
      </Board>
      {/* 3 keeps its place in round 1: the other two must not move under the thumb when it wakes up */}
      <Pad cols={3} className="gm-nb-pad">
        {BUTTONS.map((a) => {
          const asleep = a === 'three' && v.back === 2;
          return (
            <Tap key={a} disabled={off || asleep} look={asleep ? undefined : look(a)} onTap={() => give(a)} className={asleep ? 'gm-nb-asleep' : ''} aria-label={NAME[a]}>
              {LABEL[a]}
            </Tap>
          );
        })}
      </Pad>
    </>
  );
}

/** Every shape in order; under wrong ones what was right. */
function Strip({ set, trials }: { set: number; trials: Trial[] }) {
  const short: Record<Answer, string> = { two: '2번째 전', three: '3번째 전', none: '다름' };
  return (
    <ol className="gm-nb-strip">
      {trials.map((x, i) => {
        const ok = x.given === x.right;
        return (
          <li key={i} className={x.right && !ok ? 'bad' : ''}>
            <ShapePic set={set} i={x.shape} size={34} />
            <span>{x.right ? short[x.right] : '기억'}</span>
            {x.right && !ok && <span className="gm-nb-mine">{x.given ? `내 답 ${LABEL[x.given]}` : '답 없음'}</span>}
          </li>
        );
      })}
    </ol>
  );
}

const Row = ({ shapes, from, to, say }: { shapes: number[]; from: number; to: number; say: string }) => (
  <figure className="gm-nb-guide">
    <div>
      {shapes.map((s, i) => (
        <span key={i} className={i === from || i === to ? 'on' : ''}>
          <ShapePic set={0} i={s} size={34} />
        </span>
      ))}
    </div>
    <figcaption>{say}</figcaption>
  </figure>
);

const game: GameModule = {
  options: [
    { key: 'back', label: '비교', start: '2', choices: [{ value: '2', label: '2번째 전' }, { value: '3', label: '2·3번째 전' }] },
    { key: 'pace', label: '속도', start: 'slow', choices: [{ value: 'free', label: '기다려 줘요' }, { value: 'slow', label: '5초' }, { value: 'real', label: '3초 (실전)' }], hint: '3초를 고르면 실전처럼 이름 붙이기 어려운 도형도 나와요.' },
    { key: 'n', label: '문제 수', start: '10', choices: [{ value: '10', label: '10' }, { value: '20', label: '20' }, { value: '40', label: '40' }] },
  ],
  variant: (o, mode) => (mode === 'real' ? '실전' : `${o.back === '3' ? '2·3번째 전' : '2번째 전'} · ${o.pace === 'free' ? '시간 제한 없음' : o.pace === 'slow' ? '5초' : '3초'}`),
  Guide: () => (
    <>
      <p>도형이 하나씩 나왔다 사라져요. 지금 도형이 앞에 나온 도형과 같은지 답해요.</p>
      <Row shapes={[0, 1, 0]} from={0} to={2} say="두 번째 전과 같아요 → 2" />
      <Row shapes={[2, 0, 1, 2]} from={0} to={3} say="세 번째 전과 같아요 → 3 (실전 2라운드)" />
      <Row shapes={[0, 1, 2]} from={2} to={2} say="둘 다 아니에요 → 다름" />
      <p>처음 두 개(3번째 전도 물으면 세 개)는 기억만 해요. 답을 눌러도 도형은 정해진 시간 동안 그대로 있고, 시간 안에 답하지 않으면 틀린 것으로 세요.</p>
    </>
  ),
  tips: [
    '도형마다 한두 글자 이름을 붙여요. 세모, 별처럼 부르기 쉬우면 돼요.',
    '최근 두세 개의 이름을 이어 부르고, 새 도형이 나오면 맨 앞 이름을 버려요.',
    '바로 앞 도형과 같은 건 함정이에요. 답은 다름이에요.',
    '순서를 놓쳤으면 다름을 누르고, 다음 도형부터 새로 기억해요.',
    '실제 시험에서는 키보드로 답해요. 스페이스가 다름, ←가 2번째 전, →가 3번째 전이고, 여기 버튼도 왼쪽부터 그 순서예요.',
  ],
  source: '규칙과 두 라운드 구성은 공개된 안내를 따랐어요. 한 도형에 3초, 23문제와 24문제는 응시 후기로 알려진 숫자예요.',
  Play,
};
export default game;
