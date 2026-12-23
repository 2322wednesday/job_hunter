// 오늘 할 것: up to four short things for a study day (pure). What was picked (which type, which game) is kept for
// the day in Picks, so that the list does not change under the learner's thumb while answers come in.
import type { DayKey, PersistedState } from '../types/state';
import type { AreaInfo, TypeInfo } from '../types/question';
import type { GameInfo } from '../games/types';
import type { Library } from '../pack/library';
import { pool } from '../apt/select';
import { RESTED, suggestTypes, type Suggestion } from '../apt/stats';
import { gameOf, leastRecentGame } from '../games/registry';
import { dayKey, dayNum, diffDays } from '../lib/dates';
import { QUALIFY } from '../lib/gamify';

/** questions in the set of a suggested type */
export const TYPE_COUNT = 5;
/** a one-minute sprint counts even when a beginner answers fewer than 20 letters */
const ABC_SECONDS = 45;

/** 'left' = nothing has rested yet, but this type still has new questions · 'again' = nor are there new ones */
export type Why = Suggestion['why'] | 'left' | 'again';

/** Chosen once per study day; the screen keeps it (storage: picks.ts). */
export interface Picks {
  day: DayKey;
  /** 오답 due when the day was first looked at */
  review: number;
  type?: { id: string; why: Why };
  game?: string;
}

export type Task =
  | { kind: 'review'; done: boolean; left: number }
  | { kind: 'type'; done: boolean; type: TypeInfo; area: AreaInfo; why: Why; count: number; today: number }
  | { kind: 'game'; done: boolean; game: GameInfo; at: number }
  | { kind: 'abc'; done: boolean };

export interface Plan {
  /** open ones first, both groups in their usual order */
  tasks: Task[];
  picks: Picks;
}

export type PlanState = Pick<PersistedState, 'q' | 'marks' | 'games' | 'stats'>;
type Lib = Pick<Library, 'areas' | 'byType' | 'questions'>;

/** Weak, new and rested types take turns from day to day; types too small for a set only when there is nothing else. */
function pickType(lib: Lib, q: PlanState['q'], day: DayKey): Picks['type'] {
  const byType = new Map([...lib.byType].filter(([, ids]) => ids.length >= TYPE_COUNT));
  const list = suggestTypes({ areas: lib.areas, byType: byType.size ? byType : lib.byType }, q, day);
  const s = list[dayNum(day) % (list.length || 1)];
  if (!s) return undefined;
  const recent = s.why === 'rest' && diffDays(dayKey(s.stat.at), day) < RESTED;
  return { id: s.type.id, why: !recent ? s.why : s.stat.seen < s.stat.total ? 'left' : 'again' };
}

export function planOf(state: PlanState, lib: Lib, day: DayKey, saved?: Picks | null): Plan {
  const have = saved?.day === day ? saved : null;
  const today = state.stats.days[day];
  const tasks: Task[] = [];

  const left = pool({ status: 'due' }, lib, state, day).length;
  const review = Math.max(have?.review ?? 0, left);
  if (review) tasks.push({ kind: 'review', done: left === 0, left });

  // a type may be gone since the morning: its pack was removed, or the sample made way for a real pack
  const type = have?.type && lib.byType.has(have.type.id) ? have.type : pickType(lib, state.q, day);
  const area = type && lib.areas.find((a) => a.types.some((t) => t.id === type.id));
  if (type && area) {
    const ids = lib.byType.get(type.id) ?? [];
    const count = Math.min(TYPE_COUNT, ids.length);
    const n = ids.filter((id) => state.q[id] && dayKey(state.q[id].at) === day).length;
    tasks.push({ kind: 'type', done: n >= count, type: area.types.find((t) => t.id === type.id)!, area, why: type.why, count, today: n });
  }

  const game = gameOf(have?.game ?? '') ?? leastRecentGame(state.games);
  const at = state.games[game.id]?.at(-1)?.at ?? 0;
  tasks.push({ kind: 'game', done: at > 0 && dayKey(at) === day, game, at });

  tasks.push({ kind: 'abc', done: (today?.n.abc ?? 0) >= QUALIFY.abc || (today?.seconds.abc ?? 0) >= ABC_SECONDS });

  return {
    tasks: [...tasks.filter((t) => !t.done), ...tasks.filter((t) => t.done)],
    picks: { day, review, ...(type && area && { type }), game: game.id },
  };
}

/** Greeting by the hour in Korea. */
export function greeting(hour: number): string {
  if (hour >= 4 && hour < 12) return '좋은 아침이에요';
  if (hour >= 12 && hour < 17) return '좋은 오후예요';
  if (hour >= 17 && hour < 22) return '좋은 저녁이에요';
  return '늦은 밤이네요';
}
