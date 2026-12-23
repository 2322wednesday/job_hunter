// The nine games of the 역량검사, in the groups the test itself uses.
import type { GameResult } from '../types/state';
import type { GameId, GameInfo, GameModule, OptionDef, Options } from './types';

export const GAMES: GameInfo[] = [
  { id: 'nback', name: '도형 순서 기억하기', group: '기억', line: '두 번째 전, 세 번째 전 도형과 같은지 답해요', unit: '%', minutes: 3, load: () => import('./nback') },
  { id: 'promise', name: '약속 정하기', group: '기억', line: '세 친구가 모두 고른 하나를 찾아요', unit: '%', minutes: 5, load: () => import('./promise') },
  { id: 'cats', name: '고양이 술래잡기', group: '기억', line: '잠깐 보인 자리를 기억하고, 얼마나 확실한지도 답해요', unit: '%', minutes: 4, load: () => import('./cats') },
  { id: 'rps', name: '가위바위보', group: '인지', line: '언제나 내가 이기게, 빈 손을 골라요', unit: '점', minutes: 4, load: () => import('./rps') },
  { id: 'numbers', name: '숫자 누르기', group: '인지', line: '신호를 기다렸다가 규칙대로 1부터 9까지 눌러요', unit: '개', minutes: 3, load: () => import('./numbers') },
  { id: 'count', name: '개수 비교하기', group: '인지', line: '1초 동안 보고, 더 많이 나온 단어를 골라요', unit: '%', minutes: 3, load: () => import('./count') },
  { id: 'rotate', name: '도형 회전하기', group: '분석', line: '돌리고 뒤집는 순서를 머릿속으로 찾아요', unit: '개', minutes: 6, load: () => import('./rotate') },
  { id: 'path', name: '길 만들기', group: '분석', line: '울타리를 놓아 저마다 갈 곳에 닿게 해요', unit: '점', minutes: 5, load: () => import('./path') },
  { id: 'potion', name: '마법약 만들기', group: '분석', line: '결과를 보면서 어떤 약이 자주 나오는지 알아내요', unit: '%', minutes: 5, load: () => import('./potion') },
];

export const gameOf = (id: string): GameInfo | undefined => GAMES.find((g) => g.id === id);

const round = (n: number): number => Math.round(n * 10) / 10;
/** "87%", "42개", "5.5점" */
export const formatScore = (info: GameInfo, score: number): string => `${round(score)}${info.unit}`;

/** The game that was not played for the longest time; never played ones first, in the order of the list. */
export function leastRecentGame(games: Record<string, GameResult[]>): GameInfo {
  const last = (g: GameInfo) => games[g.id]?.at(-1)?.at ?? 0;
  return GAMES.reduce((a, b) => (last(b) < last(a) ? b : a));
}

/** Plays that can be compared: same mode and the same variant. */
export const sameKind = (all: GameResult[] | undefined, r: Pick<GameResult, 'mode' | 'variant'>): GameResult[] =>
  (all ?? []).filter((x) => x.mode === r.mode && x.variant === r.variant);

// ---------------------------------------------------------------- options of 연습: remembered on this phone
const key = (id: GameId) => `job-hunter:game:${id}`;

/** Every option gets a value; unknown values fall back to the start value. */
export function fillOptions(defs: OptionDef[], raw: Options): Options {
  return Object.fromEntries(defs.map((d) => [d.key, d.choices.some((c) => c.value === raw[d.key]) ? raw[d.key] : d.start]));
}
export function savedOptions(id: GameId, module: GameModule): Options {
  try {
    return fillOptions(module.options, JSON.parse(localStorage.getItem(key(id)) ?? '{}') as Options);
  } catch {
    return fillOptions(module.options, {});
  }
}
export function saveOptions(id: GameId, opts: Options): void {
  try {
    localStorage.setItem(key(id), JSON.stringify(opts));
  } catch {
    /* private mode: the choice lasts for this visit */
  }
}
