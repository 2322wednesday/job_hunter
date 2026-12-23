// The one sentence after a play of 약속 정하기. The bus round is the other way round, so it needs words of its own. No React here.
import { KINDS, type Ask, type Kind } from './questions';

export interface Trial {
  ask: Ask;
  /** second half of a round: one thing more per friend */
  hard: boolean;
  given?: number;
  rt?: number;
}
export const isRight = (x: Trial): boolean => x.given === x.ask.answer;

const HELP: Record<Kind, string> = {
  day: '요일은 달력 순서로 바꿔서 외우고, 둘째 친구부터는 겹치는 요일만 남겨요.',
  place: '장소는 ‘왼쪽 위의 오른쪽 아래’처럼 자리로 외우고, 겹치는 곳만 남겨요.',
  menu: '음식마다 짧은 이름을 붙이고, 둘째 친구부터는 겹치는 것만 남겨요.',
  bus: '버스는 본 번호를 차례로 이어 부르고, 낯선 번호를 찾아요.',
};

export function advise(trials: Trial[]): string | undefined {
  if (!trials.length) return undefined;
  const bus = (x: Trial) => x.ask.kind === 'bus';
  const share = (xs: Trial[]) => (xs.length ? xs.filter(isRight).length / xs.length : 1);

  const late = trials.filter((x) => x.given === undefined);
  if (late.length > trials.length / 5)
    return late.filter(bus).length > late.length / 2
      ? '시간이 지난 문제가 많았어요. 본 번호를 이어 부르다가, 낯선 번호가 보이면 바로 눌러요.'
      : '시간이 지난 문제가 많았어요. 둘째 친구에서 후보를 줄여 두면 마지막에 바로 누를 수 있어요.';

  // "keep what overlaps" helps only where something overlaps
  const half = (hard: boolean) => trials.filter((x) => !bus(x) && x.hard === hard);
  if (half(false).length >= 5 && half(true).length >= 5 && share(half(false)) - share(half(true)) >= 0.3)
    return '여섯 번째 문제부터 하나씩 더 나올 때 어려웠어요. 다 외우지 말고 겹치는 것만 남겨요.';

  const weak = KINDS.map((kind) => ({ kind, all: trials.filter((x) => x.ask.kind === kind) }))
    .filter((k) => k.all.length >= 3)
    .sort((a, b) => share(a.all) - share(b.all))[0];
  if (weak && share(weak.all) < 0.8) return HELP[weak.kind];
  return trials.every(bus) ? '낯선 번호를 잘 찾아냈어요.' : '겹치는 것을 잘 골라냈어요.';
}
