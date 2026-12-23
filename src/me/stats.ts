// Numbers for 나 (pure).
import type { AbcState, DayKey, DayStats, GameResult, QState } from '../types/state';
import type { AreaInfo } from '../types/question';
import type { Library } from '../pack/library';
import { DIRS, weakest, weakness as weakLetter } from '../abc/stats';
import { accuracy, statOf, type TypeStat } from '../apt/stats';
import { addDays, dayKey, diffDays, weekStart } from '../lib/dates';
import { dayXp } from '../lib/gamify';

export const num = (n: number): string => n.toLocaleString('ko-KR');
export const percent = (rate: number): string => `${Math.round(rate * 100)}%`;

// ---------------------------------------------------------------- heat map
export interface HeatCell {
  key: DayKey;
  xp: number;
  /** 0 nothing … 4 the daily goal reached */
  level: 0 | 1 | 2 | 3 | 4;
  qualified: boolean;
  /** bridged by a protection */
  frozen: boolean;
  today: boolean;
  future: boolean;
}
export interface HeatWeek {
  monday: DayKey;
  /** "12월" where a new month starts */
  month: string | null;
  cells: HeatCell[];
}

export function heatLevel(xp: number, goal: number): HeatCell['level'] {
  if (xp <= 0) return 0;
  const r = xp / Math.max(1, goal);
  return r >= 1 ? 4 : r >= 0.6 ? 3 : r >= 0.3 ? 2 : 1;
}

/** Monday–Sunday columns, oldest first; the last one contains today. Every day is measured against its own goal. */
export function heatWeeks(days: Record<DayKey, DayStats>, frozenDays: readonly DayKey[], today: DayKey, goal: number, weeks = 12): HeatWeek[] {
  const frozen = new Set(frozenDays);
  const first = addDays(weekStart(today), -7 * (weeks - 1));
  const month = (key: DayKey) => Number(key.slice(5, 7));
  return Array.from({ length: weeks }, (_, w) => {
    const monday = addDays(first, 7 * w);
    const m = month(monday);
    // the first column gets a label only when there is room for it before the next one
    const label = w ? month(addDays(monday, -7)) !== m : weeks === 1 || month(addDays(monday, 7)) === m;
    return {
      monday,
      month: label ? `${m}월` : null,
      cells: Array.from({ length: 7 }, (_, i) => {
        const key = addDays(monday, i);
        const d = days[key];
        const xp = dayXp(d);
        return { key, xp, // a day that counted is never empty, even without a single XP
          level: heatLevel(d?.qualified ? Math.max(1, xp) : xp, (key !== today && d?.goal) || goal), qualified: !!d?.qualified, frozen: !d?.qualified && frozen.has(key), today: key === today, future: diffDays(today, key) > 0 };
      }),
    };
  });
}

// ---------------------------------------------------------------- areas
/** answers before a type is called weak */
const MIN_SEEN = 3;

export interface AreaRow {
  area: AreaInfo;
  stat: TypeStat;
  /** 0..1 */
  rate: number;
  /** average seconds minus target; positive = slower */
  over: number;
  /** at most two types with many mistakes, worst first */
  weak: { id: string; name: string; rate: number }[];
}

/** Areas with at least one answer, in book order, and the names of the others. */
export function areaRows(lib: Pick<Library, 'areas' | 'byType'>, q: Record<string, QState>, today: DayKey): { rows: AreaRow[]; untouched: AreaInfo[] } {
  const rows: AreaRow[] = [];
  const untouched: AreaInfo[] = [];
  for (const area of lib.areas) {
    const stat = statOf(area.types.flatMap((t) => lib.byType.get(t.id) ?? []), q, today);
    const rate = accuracy(stat);
    if (rate === null) {
      untouched.push(area);
      continue;
    }
    const weak = area.types
      .map((t) => ({ t, s: statOf(lib.byType.get(t.id) ?? [], q, today) }))
      .filter((x) => x.s.seen >= MIN_SEEN)
      .map(({ t, s }) => ({ id: t.id, name: t.name, rate: s.ok / s.seen }))
      .filter((x) => x.rate < 0.7)
      .sort((a, b) => a.rate - b.rate)
      .slice(0, 2);
    rows.push({ area, stat, rate, over: (stat.sec ?? 0) - area.sec, weak });
  }
  return { rows, untouched };
}

// ---------------------------------------------------------------- games and alphabet
export interface GamesSummary {
  /** all of them: the results themselves are kept only for the last plays of each game (MAX_GAME_RESULTS) */
  plays: number;
  /** plays of the last 7 study days */
  week: number;
  last: { id: string; at: number; score: number } | null;
}

export const playsOf = (games: Record<string, GameResult[]>, days: Record<DayKey, DayStats>): number =>
  Math.max(
    Object.values(games).reduce((n, rs) => n + rs.length, 0),
    Object.values(days).reduce((n, d) => n + (d?.n?.game ?? 0), 0),
  );

export function gamesSummary(games: Record<string, GameResult[]>, days: Record<DayKey, DayStats>, today: DayKey): GamesSummary {
  const all = Object.entries(games).flatMap(([id, rs]) => rs.map((r) => ({ id, at: r.at, score: r.score })));
  return {
    plays: playsOf(games, days),
    week: all.filter((r) => diffDays(dayKey(r.at), today) < 7).length,
    last: all.reduce<GamesSummary['last']>((a, r) => (a && a.at >= r.at ? a : r), null),
  };
}

export interface AbcSummary {
  n: number;
  rate: number;
  /** letters that need practice as #/abc sees it, worst first, at most three */
  weak: string[];
}

export function abcSummary(abc: AbcState): AbcSummary {
  const all = Object.values(abc.letters);
  const n = all.reduce((x, s) => x + s.n, 0);
  const ok = all.reduce((x, s) => x + s.ok, 0);
  const weak = DIRS.flatMap((dir) => weakest(abc.letters, dir)).sort((a, b) => weakLetter(b.st) - weakLetter(a.st));
  return { n, rate: n ? ok / n : 0, weak: [...new Set(weak.map((x) => x.letter))].slice(0, 3) };
}
