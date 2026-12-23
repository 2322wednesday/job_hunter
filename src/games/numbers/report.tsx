// What a play of 숫자 누르기 says: successes, kinds of failure, the failed pads.
import type { PlayReport } from '../types';
import { median } from '../kit';
import { josa } from '../../pet/pet';
import { MiniPad, Rule } from './pads';
import { ORDER, type Fail, type Task } from './task';

export interface Trial {
  /** the lit number of round 1 */
  lit?: number;
  /** the pad of round 2 */
  task?: Task;
  fail?: Fail;
  /** the wrong tap, and the one that was due */
  tap?: number;
  want?: number;
  /** from the signal to the last tap */
  ms?: number;
}

const topic = (d: number) => `${d}${josa(String(d), '은/는')}`;

/** One short line: why this trial failed. */
export function reason({ fail, tap, want, lit, task }: Trial): string {
  if (fail === 'early') return '너무 빨랐어요';
  if (fail === 'other') return `${lit}에 불이 켜졌어요`;
  if (fail === 'skip') return `${topic(tap!)} 건너뛰어야 해요`;
  if (fail === 'twice') return task!.twice.includes(want!) && tap !== want ? `${topic(want!)} 두 번 눌러야 해요` : `${topic(tap!)} 두 번만 눌러요`;
  return `${want}${josa(String(want), '을/를')} 누를 차례였어요`;
}

const failed = (xs: Trial[], f: Fail) => xs.filter((x) => x.fail === f).length;

function advice(trials: Trial[]): string | undefined {
  if (!trials.length) return undefined;
  const bad = trials.filter((x) => x.fail);
  /** round 1 alone: no rule and no next number to speak of */
  const lightOnly = trials.every((x) => !x.task);
  if (!bad.length) return `한 번도 실패하지 않았어요. ${lightOnly ? '이제 불이 켜지면 조금씩 더 빨리 눌러 보세요.' : '이제 누르면서 다음 숫자를 미리 찾아 보세요.'}`;
  const say: [Fail, string][] = [
    ['early', '신호보다 먼저 누를 때가 있었어요. 2초 안에는 신호가 오지 않으니, 보고 나서 눌러도 늦지 않아요.'],
    ['twice', '두 번 누르는 숫자에서 틀릴 때가 있었어요. ‘셋셋’처럼 이어서 세면서 같은 박자로 두 번 눌러 보세요.'],
    ['skip', '건너뛸 숫자를 누를 때가 있었어요. 시작하기 전에 ‘다섯 빼고’처럼 한 번 말해 보세요.'],
    ['order', '순서를 놓칠 때가 있었어요. 속으로 숫자를 세면서, 찾은 다음에 눌러 보세요.'],
    ['other', '다른 숫자를 누를 때가 있었어요. 불이 켜진 자리를 눈으로 본 뒤에 손을 움직여 보세요.'],
  ];
  const [, text] = say.map(([f, s]) => [failed(trials, f), s] as const).sort((a, b) => b[0] - a[0])[0];
  if (bad.length > 1 || trials.length < 4) return text;
  return `한 번만 실패했어요. ${lightOnly ? '이제 불이 켜지면 조금씩 더 빨리 눌러 보세요.' : '규칙을 한 번 말하고 바로 시작하면 더 많이 할 수 있어요.'}`;
}

export function report(trials: Trial[]): PlayReport {
  const light = trials.filter((x) => x.lit !== undefined);
  // too early in round 2: the rule was never seen
  const order = trials.filter((x) => x.task && x.fail !== 'early');
  // a trial says something about a rule only when it came to one of its numbers
  const came = (rule: 'twice' | 'skip') => order.filter((x) => x.task![rule].some((d) => !x.fail || x.fail === rule || d < x.want!));
  const doubles = came('twice');
  const skips = came('skip');
  const ok = trials.filter((x) => !x.fail);
  const rt = median(ok.filter((x) => (light.length ? x.lit !== undefined : true)).map((x) => x.ms!));
  const without = (xs: Trial[], f: Fail): [number, number] => [xs.length - failed(xs, f), xs.length];
  const parts = Object.fromEntries(
    [
      ['불 켜진 숫자', [light.filter((x) => !x.fail).length, light.length] as [number, number]] as const,
      ['두 번 누르기', without(doubles, 'twice')] as const,
      ['건너뛰기', without(skips, 'skip')] as const,
      ['순서', without(order, 'order')] as const,
    ].filter(([, [, n]]) => n),
  );
  const early = failed(trials, 'early');
  const shown = trials.filter((x) => x.fail && x.fail !== 'early');
  return {
    score: ok.length,
    ok: ok.length,
    n: trials.length,
    rt,
    parts,
    facts: [
      { label: '너무 빨리 누름', value: `${early}번` },
      ...(rt === undefined ? [] : [light.length ? { label: '반응 시간', value: `${(rt / 1000).toFixed(2)}초` } : { label: '한 판에 걸린 시간', value: `${(rt / 1000).toFixed(1)}초` }]),
    ],
    advice: advice(trials),
    review: shown.length ? <Failed trials={shown} /> : undefined,
  };
}

/** The failed pads: the rule, the wrong tap (✕) and the key that was due (○). */
function Failed({ trials }: { trials: Trial[] }) {
  return (
    <>
      <p className="gm-nu-legend">✕ 잘못 누른 숫자 · ○ 누를 차례였던 숫자</p>
      <ol className="gm-nu-failed">
        {trials.map((x, i) => (
          <li key={i}>
            <MiniPad pad={x.task?.pad ?? ORDER} bad={x.tap} good={x.want} />
            <div>
              {x.task ? <Rule task={x.task} small /> : <span className="gm-nu-legend">불 켜진 숫자</span>}
              <b>{reason(x)}</b>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
