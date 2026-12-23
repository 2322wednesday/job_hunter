// 개수 비교하기: two clouds of words for a second. Which word was there more often?
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { GameModule, PlayProps, PlayReport } from '../types';
import { useScript } from '../stage';
import { HALF_FRAME, median, Pad, percent, tally, Tap, useKeys } from '../kit';
import { sfx } from '../../lib/sfx';
import { Icon } from '../../components/Icon';
import { CLEAR, leaning, more, practiceCounts, ratio, realCounts, seconds, sides, Stairs, type Counts, type Side } from './items';
import { josa, wordPairs } from './words';
import { inkIn } from './cloud';
import { compose, draw, painted, type Picture } from './picture';
import './count.css';

const SHOW: Record<string, number> = { slow: 1500, real: 1000, fast: 700 };
const LIMIT = 3000;
/** empty halves before a picture that does not follow an answer */
const LEAD = 400;

interface Trial {
  counts: Counts;
  picture: Picture;
  given?: Side;
  rt?: number;
}

interface View {
  words: [string, string] | null;
  /** 'show': the picture is on · 'ask': the buttons are open */
  phase: 'rest' | 'show' | 'ask' | 'done';
  given?: Side;
  /** 연습: how many there were, and whether large letters made the wrong side look fuller */
  counts?: Counts;
  fooled?: boolean;
  /** the picture stays until 다음 */
  look?: boolean;
}

/** The side that was chosen had fewer words, but the darker half. */
const fooled = ({ counts, given, picture: { spots } }: Trial): boolean =>
  !!given && !!more(counts) && given !== more(counts) && inkIn(spots[SIDES.indexOf(given)]) > inkIn(spots[1 - SIDES.indexOf(given)]);

const REST: View = { words: null, phase: 'rest' };
const SIDES: Side[] = ['left', 'right'];
const LEVEL: Record<string, string> = { easy: '쉽게', real: '실전 차이', fit: '맞춤' };

function report(trials: Trial[], stairs: Stairs | null): PlayReport {
  const asked = trials.filter((x) => more(x.counts)); // ties are not scored
  const right = (x: Trial) => x.given === more(x.counts);
  const ok = asked.filter(right);
  const parts = {
    ...tally(asked, (x) => (ratio(x.counts) >= CLEAR ? '차이가 클 때' : '비슷할 때'), right, ['차이가 클 때', '비슷할 때']),
    ...tally(asked, (x) => (more(x.counts) === 'left' ? '왼쪽이 많을 때' : '오른쪽이 많을 때'), right, ['왼쪽이 많을 때', '오른쪽이 많을 때']),
  };
  const late = trials.filter((x) => !x.given).length;
  const wrong = trials.filter((x) => x.given && more(x.counts) && !right(x));
  const large = wrong.filter(fooled).length;
  const lean = leaning(trials.filter((x) => x.given && !right(x)).map((x) => x.given!));
  const time = seconds(trials.flatMap((x) => x.rt ?? []));
  const limit = stairs?.limit();
  const score = percent(ok.length, asked.length);
  const [big, bigN] = parts['차이가 클 때'] ?? [0, 0];
  const advice = (): string | undefined => {
    if (!asked.length) return undefined;
    if (late >= Math.max(2, trials.length / 10)) return '시간이 지난 문제가 많았어요. 그림이 사라지면 첫 느낌대로 바로 눌러요.';
    if (large >= 3 && large >= wrong.length / 3) return '글자가 큰 쪽을 더 많다고 본 적이 여러 번 있었어요. 글자 크기는 잊고, 더 촘촘한 쪽을 골라 보세요.';
    if (lean) return `헷갈릴 때 ${lean === 'left' ? '왼쪽' : '오른쪽'}을 자주 골랐어요. 확신이 없으면 ${lean === 'left' ? '오른쪽' : '왼쪽'}도 한 번 더 떠올려 보세요.`;
    // the staircase keeps the score at 70-80 % for good and weak eyes: the difference is what tells about the learner
    if (stairs)
      return limit
        ? `맞춤 점수는 70~80%에 머물도록 조절돼요. 지금은 한쪽이 ${Math.round(limit * 100)}%쯤 많으면 알아봐요. 실전은 10~20% 차이로 나와요.`
        : '맞춤은 맞힐수록 어려워져서 점수가 크게 오르지 않아요. 문제 수를 늘리면 몇 % 차이까지 알아보는지 나와요.';
    // 쉽게 has only large differences: nothing there was "similar"
    if (bigN === asked.length ? score < 80 : bigN >= 4 && big / bigN < 0.75) return '차이가 큰 문제를 놓쳤어요. 한쪽씩 보지 말고 가운데 선을 보면서 양쪽을 한꺼번에 담아 보세요.';
    return score >= 80 ? '눈대중이 정확해요. 지금처럼 첫 느낌을 믿으면 돼요.' : '비슷한 문제는 누구나 헷갈려요. 글자 크기 말고 더 촘촘한 쪽을 고르면 조금 더 맞아요.';
  };
  return {
    score,
    ok: ok.length,
    n: asked.length,
    rt: median(trials.flatMap((x) => x.rt ?? [])),
    parts,
    facts: [
      ...(time ? [{ label: '답한 시간', value: time }] : []),
      ...(limit ? [{ label: '구별한 차이', value: `${Math.round(limit * 100)}%` }] : late ? [{ label: '시간 초과', value: `${late}번` }] : []),
    ],
    advice: advice(),
    review: <Review trials={trials} />,
  };
}

function Play({ t, mode, opts, onDone }: PlayProps) {
  const real = mode === 'real';
  const canvas = useRef<HTMLCanvasElement>(null);
  const [v, setV] = useState<View>(REST);

  useScript(
    t,
    async () => {
      const n = real ? 46 : Number(opts.n);
      const ms = real ? SHOW.real : SHOW[opts.show];
      const stairs = !real && opts.level === 'fit' ? new Stairs() : null;
      const order = sides(n);
      const list = real ? realCounts() : stairs ? null : practiceCounts(opts.level === 'real' ? 'real' : 'easy', n);
      const words = wordPairs(n);
      const trials: Trial[] = [];
      const now = () => report(trials, stairs);
      t.partial = now;
      let ready: Picture | null = null;
      let counts: Counts = [0, 0];
      /** finds the places and draws the picture of question `i` while the canvas is hidden */
      const prepare = (i: number) => {
        counts = list ? list[i] : stairs!.next(order[i]);
        ready = compose(canvas.current!, words[i], counts, !real && opts.level === 'easy');
        draw(canvas.current!, ready);
      };

      t.hud({ label: real ? undefined : LEVEL[opts.level], step: 0, of: n, right: real ? undefined : 0 });
      await t.countdown('더 많이 나온 단어를 골라요');

      for (let i = 0; i < n; i++) {
        const trial = await t.trial(async (again): Promise<Trial> => {
          t.hud({ step: i + 1, endsAt: undefined });
          if (again || !ready) {
            // new words in new places after a break: nobody sees the same picture twice
            if (again) words[i] = wordPairs(1)[0];
            flushSync(() => setV({ words: words[i], phase: 'rest' }));
            prepare(i);
            await t.wait(LEAD);
          }
          const picture = ready!;
          flushSync(() => setV({ words: words[i], phase: 'show' }));
          await t.wait(ms - (await painted()) - HALF_FRAME);
          flushSync(() => setV({ words: words[i], phase: 'ask' }));
          ready = null;
          t.hud({ endsAt: t.now() + LIMIT, total: LIMIT });
          const key = more(counts);
          t.key = key ?? undefined;
          t.wrong = key === 'left' ? 'right' : 'left';
          const a = await t.answer<Side>(LIMIT);
          return { counts, picture, given: a?.value, rt: a?.rt };
        });
        trials.push(trial);
        t.hud({ endsAt: undefined });
        const { given } = trial;
        const last = i === n - 1;

        if (real) {
          setV({ words: words[i], phase: 'done', given });
          await t.trial(async () => {
            if (!last) prepare(i + 1);
            await t.wait(given ? 350 : 1000);
          });
          continue;
        }
        const ok = given === more(trial.counts);
        stairs?.answer(ok);
        if (ok) {
          sfx.correct();
          t.hud({ right: trials.filter((x) => x.given === more(x.counts)).length });
          setV({ words: words[i], phase: 'done', given, counts: trial.counts });
          await t.trial(() => t.wait(900));
        } else {
          sfx.wrong();
          // the canvas still holds the picture of this question
          setV({ words: words[i], phase: 'done', given, counts: trial.counts, fooled: fooled(trial), look: true });
          await t.trial(
            async () => {
              await t.wait(500); // a late or second tap for the answer must not close the solution
              t.key = 'next';
              t.wrong = undefined;
              await t.answer();
            },
            { hold: true },
          );
        }
      }
      return now();
    },
    onDone,
  );

  const give = (x: Side | 'next') => void t.give(x);
  const side = (s: Side) => v.phase === 'ask' && give(s);
  const next = () => v.look && give('next');
  useKeys({ ArrowLeft: () => side('left'), ArrowRight: () => side('right'), Enter: next, Space: next });
  const right = v.counts && more(v.counts);

  return (
    <div className="gm-co" data-fooled={v.fooled || undefined}>
      <div className="gm-co-heads">
        {SIDES.map((s, i) => (
          <div key={s} data-more={right === s || undefined}>
            {v.counts && v.words && (
              <>
                <span>{v.words[i]}</span>
                <b className="num">{v.counts[i]}</b>
                {right === s && <Icon name="check" size={18} />}
                {v.given === s && v.look && <span className="gm-co-mine">내 답</span>}
              </>
            )}
          </div>
        ))}
      </div>
      <div className="gm-co-pic" data-more={v.look && right ? right : undefined}>
        <canvas ref={canvas} data-on={v.phase === 'show' || v.look || undefined} aria-hidden />
      </div>
      <p className="gm-co-say" role="status">
        {v.phase !== 'done' ? '' : v.counts && v.words ? told(v.words, v.counts, v.given) : v.given ? '답했어요' : '시간이 지났어요'}
        {v.fooled && <span>고른 쪽은 글자가 커서 많아 보였어요</span>}
      </p>
      {v.look ? (
        <Pad cols={1}>
          <button type="button" className="btn gm-co-next" onClick={next}>
            다음
          </button>
        </Pad>
      ) : (
        <Pad>
          {SIDES.map((s, i) => (
            <Tap key={s} className="gm-co-key" disabled={v.phase !== 'ask'} look={v.phase === 'done' && v.given === s ? (v.counts ? 'ok' : 'on') : undefined} onTap={() => give(s)}>
              {v.words?.[i] ?? ''}
            </Tap>
          ))}
        </Pad>
      )}
    </div>
  );
}

function told(words: [string, string], counts: Counts, given?: Side): string {
  const s = `‘${words[more(counts) === 'left' ? 0 : 1]}’`;
  const word = josa(words[more(counts) === 'left' ? 0 : 1], '이', '가').slice(-1);
  return `${given ? '' : '시간이 지났어요. '}${s}${word} ${Math.abs(counts[0] - counts[1])}개 더 많았어요`;
}

/** Wrong questions; a tap brings the picture back. */
function Review({ trials }: { trials: Trial[] }) {
  const [open, setOpen] = useState<number>();
  const wrong = trials.map((x, i) => ({ ...x, i })).filter((x) => more(x.counts) && x.given !== more(x.counts));
  const ties = trials.filter((x) => !more(x.counts)).length;
  return (
    <div className="gm-co-review">
      {wrong.length ? <p className="small muted">누르면 그때 그림을 다시 볼 수 있어요.</p> : <p>틀린 문제가 없어요.</p>}
      <div className="list">
        {wrong.map(({ i, counts, picture, given }) => (
          <div key={i}>
            <button type="button" className="gm-co-row" aria-expanded={open === i} onClick={() => setOpen(open === i ? undefined : i)}>
              <span className="gm-co-no num">{i + 1}번</span>
              {SIDES.map((s, k) => (
                <span key={s} data-more={more(counts) === s || undefined}>
                  {picture.words[k]} <b className="num">{counts[k]}</b>
                </span>
              ))}
              <span className="gm-co-ans">{given ? `내 답 ${picture.words[SIDES.indexOf(given)]}` : '답 없음'}</span>
            </button>
            {open === i && <Again picture={picture} more={more(counts)!} />}
          </div>
        ))}
      </div>
      {ties > 0 && <p className="small muted">양쪽 개수가 같았던 {ties}문제는 점수에서 뺐어요.</p>}
    </div>
  );
}

function Again({ picture, more }: { picture: Picture; more: Side }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current!;
    const seen = new ResizeObserver(() => draw(c, picture));
    seen.observe(c);
    return () => seen.disconnect();
  }, [picture]);
  return (
    <div className="gm-co-pic" data-more={more} style={{ aspectRatio: `${picture.w} / ${picture.h}` }}>
      <canvas ref={canvas} data-on role="img" aria-label={`${picture.words[0]} ${picture.spots[0].length}개, ${picture.words[1]} ${picture.spots[1].length}개`} />
    </div>
  );
}

// ---------------------------------------------------------------- 하는 방법
/** x, y, size of the words in one half of 110 × 96 */
const FEW: [number, number, number][] = [[30, 26, 15], [78, 40, 11], [40, 54, 11], [82, 74, 19], [30, 82, 11]];
const MANY: [number, number, number][] = [[28, 18, 11], [76, 20, 15], [46, 36, 11], [88, 44, 11], [26, 52, 15], [70, 62, 11], [36, 72, 11], [86, 82, 15], [42, 90, 11]];
const LARGE: [number, number, number][] = [[32, 24, 23], [78, 48, 23], [34, 76, 23]];
const SMALL: [number, number, number][] = [[26, 20, 11], [72, 28, 11], [42, 46, 11], [88, 56, 11], [30, 72, 11], [74, 84, 11]];

function Sample({ words, spots, say }: { words: [string, string]; spots: [typeof FEW, typeof FEW]; say: string }) {
  return (
    <figure className="gm-co-guide">
      <svg viewBox="0 0 224 100" role="img" aria-label={`${words[0]} ${spots[0].length}개, ${words[1]} ${spots[1].length}개`}>
        <line x1="112" y1="6" x2="112" y2="94" />
        {spots.map((half, k) => half.map(([x, y, s], i) => (
          <text key={`${k}${i}`} x={x + k * 112} y={y + s * 0.36} fontSize={s} textAnchor="middle">
            {words[k]}
          </text>
        )))}
      </svg>
      <div aria-hidden>
        {words.map((w, k) => (
          <span key={w} className={spots[k].length > spots[1 - k].length ? 'on' : ''}>
            {w}
          </span>
        ))}
      </div>
      <figcaption>{say}</figcaption>
    </figure>
  );
}

const game: GameModule = {
  options: [
    { key: 'show', label: '보여 주는 시간', start: 'slow', choices: [{ value: 'slow', label: '1.5초' }, { value: 'real', label: '1초 (실전)' }, { value: 'fast', label: '0.7초' }] },
    {
      key: 'level',
      label: '난이도',
      start: 'easy',
      choices: [{ value: 'easy', label: '쉽게' }, { value: 'real', label: '실전' }, { value: 'fit', label: '맞춤' }],
      hint: '맞춤은 맞히면 차이를 줄이고, 틀리면 늘려요',
    },
    { key: 'n', label: '문제 수', start: '10', choices: [{ value: '10', label: '10' }, { value: '20', label: '20' }, { value: '46', label: '46' }] },
  ],
  // the score of 맞춤 depends on its length: it begins easy and settles later
  variant: (o, mode) => (mode === 'real' ? '실전' : `${o.show === 'slow' ? '1.5초' : o.show === 'fast' ? '0.7초' : '1초'} · ${LEVEL[o.level]}${o.level === 'fit' ? ` · ${o.n}문제` : ''}`),
  Guide: () => (
    <>
      <p>왼쪽과 오른쪽에 서로 반대되는 단어가 여러 번 나와요. 1초 뒤에 사라지면, 더 많이 나온 단어를 골라요.</p>
      <Sample words={['낙엽', '새싹']} spots={[FEW, MANY]} say="왼쪽 5개, 오른쪽 9개 → 새싹" />
      <Sample words={['천국', '지옥']} spots={[LARGE, SMALL]} say="글자가 커도 개수가 적으면 답이 아니에요 → 지옥" />
      <p>답은 3초 안에 눌러요. 뒤로 갈수록 두 쪽의 개수가 비슷해져요.</p>
    </>
  ),
  tips: [
    '세지 마세요. 1초에 셀 수 있는 건 네댓 개뿐이에요.',
    '가운데 선을 보면서 양쪽을 한꺼번에 눈에 담아요.',
    '글자 크기는 잊고 단어 사이의 간격을 봐요. 더 촘촘한 쪽이 많아요.',
    '첫 느낌으로 바로 눌러요. 사라진 그림은 오래 생각해도 더 보이지 않아요.',
  ],
  source: '1초 보기, 3초 안에 답하기, 46문제는 공개된 안내에 나온 숫자예요. 개수의 차이와 점수에서 빠지는 ‘같은 개수’ 4문제는 응시 후기로 알려진 내용이에요.',
  Play,
};
export default game;
