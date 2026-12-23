// What a play of 가위바위보 says: points, the six cases (hand × side), one piece of advice.
import type { PlayReport } from '../types';
import { median, percent } from '../kit';
import { HandPic } from './hands';
import { answerFor, HANDS, WORD, type Hand, type Kind, type Question, type Side } from './rounds';

export interface Trial extends Question {
  /** the round it was asked in */
  kind: Kind;
  given: Hand;
  rt: number;
}

const SIDES: readonly Side[] = ['me', 'other'];
export const SIDE: Record<Side, string> = { me: '내 손', other: '상대 손' };
const good = (x: Trial) => x.given === x.right;
const count = (xs: Trial[]): [number, number] => [xs.filter(good).length, xs.length];
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}초`;

/** "바위를 이기는 손은 보예요" */
export const why = ({ side, shown }: Pick<Question, 'side' | 'shown'>): string => `${WORD[shown]}${side === 'me' ? '를 이기는' : '에 지는'} 손은 ${WORD[answerFor(side, shown)]}예요`;

function advice(trials: Trial[]): string | undefined {
  if (!trials.length) return undefined;
  const missed = trials.filter((x) => !good(x));
  if (!missed.length) return '한 번도 틀리지 않았어요. 이제 조금씩 더 빨리 눌러 보세요.';
  /** clearly more mistakes in the first group */
  const weaker = (a: Trial[], b: Trial[]) => a.length >= 4 && b.length >= 4 && percent(...count(a)) <= percent(...count(b)) - 15;
  // the change is judged inside the mixed round: rounds 1 and 2 are easier anyway
  const mix = trials.filter((x) => x.kind === 'mix');
  if (weaker(mix.filter((x) => x.turn), mix.filter((x) => !x.turn))) return '묻는 쪽이 바뀐 바로 다음 문제에서 자주 틀렸어요. 물음표가 옮겨 가면 반 박자만 쉬고 누르세요.';
  if (weaker(mix, trials.filter((x) => x.kind !== 'mix'))) return '내 손과 상대 손이 섞이면 더 자주 틀렸어요. 연습에서 섞기만 골라 따로 익혀 보세요.';
  const [worst, second] = SIDES.flatMap((side) => HANDS.map((shown) => ({ side, shown, n: missed.filter((x) => x.side === side && x.shown === shown).length }))).sort((a, b) => b.n - a.n);
  if (worst.n >= 2 && worst.n > second.n && worst.n > missed.length / 3) return `이 경우를 가장 많이 틀렸어요. ${why(worst)}. 그대로 외워 두면 빨라져요.`;
  const [me, other] = SIDES.map((s) => trials.filter((x) => x.side === s));
  if (weaker(other, me)) return '상대 손을 고를 때 더 자주 틀렸어요. 연습에서 상대 손만 골라 따로 익혀 보세요.';
  if (missed.length > trials.length / 10) return `틀리면 1점이 깎여요. 조금 늦더라도 ${mix.length ? '누구 손이 비었는지 먼저 보고, 그다음에 나온 손을 보세요' : '나온 손을 확실히 보고 나서 누르세요'}.`;
  return '거의 다 맞혔어요. 지금 정확도를 지키면서 속도를 올려 보세요.';
}

export function report(trials: Trial[]): PlayReport {
  const ok = trials.filter(good);
  const wrong = trials.length - ok.length;
  const rt = median(ok.map((x) => x.rt));
  const parts = Object.fromEntries(
    [
      [SIDE.me, count(trials.filter((x) => x.side === 'me'))] as const,
      [SIDE.other, count(trials.filter((x) => x.side === 'other'))] as const,
      ['바뀐 직후', count(trials.filter((x) => x.turn))] as const,
    ].filter(([, [, n]]) => n),
  );
  return {
    score: Math.max(0, ok.length - wrong),
    ok: ok.length,
    n: trials.length,
    rt,
    parts,
    facts: [{ label: '틀림', value: `${wrong}번` }, ...(rt === undefined ? [] : [{ label: '보통 걸린 시간', value: seconds(rt) }])],
    advice: advice(trials),
    review: trials.length ? <Cases trials={trials} /> : undefined,
  };
}

/** The six cases: what was shown, what was right, how often and how fast. */
function Cases({ trials }: { trials: Trial[] }) {
  return (
    <div className="gm-rp-cases">
      {SIDES.filter((side) => trials.some((x) => x.side === side)).map((side) => (
        <table key={side}>
          <caption>{side === 'me' ? '내 손을 고를 때 (이기는 손)' : '상대 손을 고를 때 (지는 손)'}</caption>
          <thead>
            <tr>
              <th>나온 손 → 답</th>
              <th>맞힘</th>
              <th>시간</th>
            </tr>
          </thead>
          <tbody>
            {HANDS.map((shown) => {
              const all = trials.filter((x) => x.side === side && x.shown === shown);
              const [ok, n] = count(all);
              const rt = median(all.filter(good).map((x) => x.rt));
              const right = answerFor(side, shown);
              return (
                <tr key={shown} className={ok < n ? 'bad' : ''}>
                  <td>
                    <span>
                      <HandPic hand={shown} size={34} label={WORD[shown]} />→<HandPic hand={right} size={34} label={WORD[right]} />
                    </span>
                  </td>
                  <td className="num">
                    {ok}/{n}
                    {ok < n && <em> {n - ok}번 틀림</em>}
                  </td>
                  <td className="num">{rt === undefined ? '–' : seconds(rt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ))}
    </div>
  );
}
