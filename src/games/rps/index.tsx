// 가위바위보: one hand is missing, mine or the other's. Choose it so that I win.
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { GameModule, PlayProps } from '../types';
import { useScript } from '../stage';
import { Board, oneOf, Pad, Tap, useKeys } from '../kit';
import { CatFace, HamFace, type FaceLook } from '../art';
import { sfx } from '../../lib/sfx';
import { HANDS, makeRound, WORD, type Hand, type Kind, type Question, type Side } from './rounds';
import { HandPic } from './hands';
import { report, SIDE, why, type Trial } from './report';
import './rps.css';

/** both cards closed before the hand appears */
const LEAD = 640;
const AFTER = { real: 1000, ok: 500, bad: 1100 };
const REAL: [Kind, number][] = [['me', 40_000], ['other', 40_000], ['mix', 100_000]];
const LABEL: Record<Kind, string> = { ...SIDE, mix: '섞기' };
const TASK: Record<Kind, string> = {
  me: '내 손을 골라요.\n이기는 손이에요.',
  other: '상대 손을 골라요.\n상대가 지는 손이에요.',
  mix: '물음표가 있는 손을 골라요.\n언제나 내가 이겨요.',
};

interface View {
  /** null: both cards closed */
  q: Question | null;
  given?: Hand;
  /** 연습: show what was right */
  tell?: boolean;
}

function Play({ t, mode, opts, onDone }: PlayProps) {
  const real = mode === 'real';
  const [v, setV] = useState<View>({ q: null });
  /** when the question was really on the screen */
  const seen = useRef(0);

  useScript(
    t,
    async () => {
      const rounds: [Kind, number][] = real || opts.round === 'all' ? REAL : [[opts.round as Kind, Number(opts.time) * 1000]];
      const trials: Trial[] = [];
      t.partial = () => report(trials);
      let right = 0;

      for (const [r, [kind, ms]] of rounds.entries()) {
        setV({ q: null });
        t.hud({ label: rounds.length > 1 ? `${r + 1}라운드 · ${LABEL[kind]}` : LABEL[kind], right: real ? undefined : right, endsAt: undefined });
        await t.countdown(TASK[kind]);
        const end = t.now() + ms;
        t.hud({ endsAt: end, total: ms, clock: true });

        for (const q of makeRound(kind, Math.ceil(ms / LEAD))) {
          // the answer is on the list as soon as it is given; a break after it only shows it again
          const a = await t.trial(async () => {
            setV({ q: null });
            await t.wait(Math.min(LEAD, end - t.now()));
            if (t.now() >= end) return undefined;
            flushSync(() => setV({ q }));
            seen.current = t.now();
            requestAnimationFrame(() => (seen.current = t.now()));
            t.key = q.right;
            t.wrong = oneOf(Math.random, HANDS.filter((h) => h !== q.right));
            return t.answer<Hand>(end - t.now());
          });
          if (!a) break;
          trials.push({ ...q, kind, given: a.value, rt: Math.max(0, t.now() - seen.current) });
          const ok = a.value === q.right;
          if (!real) {
            if (ok) t.hud({ right: ++right });
            if (ok) sfx.correct();
            else sfx.wrong();
          }
          await t.trial(async () => {
            setV({ q, given: a.value, tell: !real });
            await t.wait(real ? AFTER.real : ok ? AFTER.ok : AFTER.bad);
          });
          if (t.now() >= end) break;
        }
        // also keeps a late tap off the buttons of the result
        await t.card('시간이 다 됐어요', 1200);
      }
      return report(trials);
    },
    onDone,
  );

  const give = (h: Hand) => void t.give(h);
  useKeys({ ArrowLeft: () => give('scissors'), ArrowDown: () => give('rock'), ArrowRight: () => give('paper') });
  const { q, given, tell } = v;
  const ok = given === q?.right;
  const look = (h: Hand) => (!given ? undefined : tell ? (h === q!.right ? 'ok' : h === given ? 'bad' : 'dim') : h === given ? 'on' : undefined);

  return (
    <>
      <Board className="gm-rp-board">
        <Table q={q} filled={given && (tell ? q!.right : given)} look={given && (tell ? 'ok' : 'on')} face={given && tell ? (ok ? 'happy' : 'oh') : 'plain'} />
        <p className="gm-rp-say" role="status" data-look={given && tell ? (ok ? 'ok' : 'bad') : undefined}>
          {!given ? '' : !tell ? '답했어요' : ok ? '맞았어요' : why(q!)}
        </p>
      </Board>
      <Pad cols={3} className="gm-rp-pad">
        {HANDS.map((h) => (
          <Tap key={h} disabled={!q || !!given} look={look(h)} onTap={() => give(h)}>
            <HandPic hand={h} />
            {WORD[h]}
          </Tap>
        ))}
      </Pad>
    </>
  );
}

/** Me on the left, the other on the right, a card for each. `filled`: the hand that was put on the empty card. */
function Table({ q, filled, look, face = 'plain', small }: { q: Question | null; filled?: Hand; look?: 'on' | 'ok'; face?: FaceLook; small?: boolean }) {
  const player = (side: Side) => {
    const asked = q?.side === side;
    const hand = asked ? filled : q?.shown;
    const Face = side === 'me' ? HamFace : CatFace;
    return (
      <div className="gm-rp-player" data-asked={asked || undefined}>
        <div className="gm-rp-face">
          <Face look={side === 'me' ? face : 'plain'} />
        </div>
        <span>{side === 'me' ? '나' : '상대'}</span>
        <div className="gm-rp-card" data-closed={!q || undefined} data-look={asked ? look : undefined}>
          {hand ? <HandPic hand={hand} label={WORD[hand]} /> : q ? <b>?</b> : null}
        </div>
      </div>
    );
  };
  return (
    <div className={`gm-rp-table ${small ? 'small' : ''}`}>
      {player('me')}
      {player('other')}
    </div>
  );
}

const Scene = ({ q, say }: { q: Omit<Question, 'turn'>; say: string }) => (
  <figure className="gm-rp-guide">
    <Table q={{ ...q, turn: false }} small />
    <span className="gm-rp-then" aria-hidden>
      →
    </span>
    <div className="gm-rp-pick">
      <HandPic hand={q.right} />
      <b>{WORD[q.right]}</b>
    </div>
    <figcaption>{say}</figcaption>
  </figure>
);

const game: GameModule = {
  options: [
    { key: 'round', label: '라운드', start: 'me', choices: [{ value: 'me', label: '내 손' }, { value: 'other', label: '상대 손' }, { value: 'mix', label: '섞기' }, { value: 'all', label: '전체' }] },
    { key: 'time', label: '시간', start: '30', choices: [{ value: '30', label: '30초' }, { value: '60', label: '60초' }], hint: '전체를 고르면 실전처럼 40초, 40초, 100초예요.' },
  ],
  variant: (o, mode) => (mode === 'real' ? '실전' : o.round === 'all' ? '전체' : `${LABEL[o.round as Kind]} · ${o.time}초`),
  Guide: () => (
    <>
      <p>왼쪽이 나, 오른쪽이 상대예요. 물음표가 있는 손을 골라요. 규칙은 하나, 언제나 내가 이겨야 해요.</p>
      <Scene q={{ side: 'me', shown: 'rock', right: 'paper' }} say="내 손이 비면 이기는 손을 골라요." />
      <Scene q={{ side: 'other', shown: 'rock', right: 'scissors' }} say="상대 손이 비면 지는 손을 골라요." />
      <p>1라운드는 내 손, 2라운드는 상대 손, 3라운드는 섞여서 나와요. 비기면 틀린 답이에요. 정해진 시간 안에 많이 맞히고, 틀리면 1점이 깎여요.</p>
    </>
  ),
  tips: [
    '누구 손이 비었는지 먼저 보고, 그다음에 나온 손을 봐요.',
    '상대 손은 따로 외워요. 바위를 보면 가위, 가위를 보면 보, 보를 보면 바위예요.',
    '묻는 쪽이 바뀐 바로 다음 문제가 가장 위험해요. 거기서만 반 박자 쉬어요.',
    '하나 틀리면 하나 맞힌 게 사라져요. 서두르기보다 정확하게 눌러요.',
  ],
  source: '규칙과 세 라운드 구성은 공개된 안내를 따랐어요. 40초, 40초, 100초는 응시 후기로 알려진 숫자이고, 맞힌 수에서 틀린 수를 빼는 점수는 공식 기준이 아니에요.',
  Play,
};
export default game;
