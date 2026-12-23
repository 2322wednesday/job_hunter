// The end of a game: history, XP, snack and streak in one synchronous step. Called once per play by the shell.
import type { GameResult, StreakEvent } from '../types/state';
import type { GameId, GameMode, PlayReport } from './types';
import { useStore } from '../state/store';
import { dayKey, studyDayNum } from '../lib/dates';
import { XP } from '../lib/gamify';
import { nextFood } from '../pet/foods';
import { sameKind } from './registry';

export interface Played {
  id: GameId;
  mode: GameMode;
  variant: string;
  report: PlayReport;
  /** time in the game without pauses */
  seconds: number;
  /** played to the end; an unfinished 실전 run leaves no result */
  finished: boolean;
  paused: boolean;
  /** when it was played, if it is booked later (epoch ms) */
  at?: number;
}

export interface Booked {
  xp: number;
  events: StreakEvent[];
  food?: string;
  /** comparable plays before this one */
  prev?: GameResult;
  best?: GameResult;
  /** better than every comparable play before (never on the first one) */
  record: boolean;
}

/** a play that was left with fewer answers than this was a look around */
export const MIN_ANSWERS = 3;
/** also the answers that could not be judged */
export const answersIn = (r: PlayReport): number => r.answered ?? r.n;
/** a game never brings more XP than this many minutes */
const MAX_MINUTES = 10;

export function bookGame({ id, mode, variant, report, seconds, finished, paused, at = Date.now() }: Played): Booked {
  const s = useStore.getState();
  const before = sameKind(s.games[id], { mode, variant });
  const prev = before.at(-1);
  const best = before.reduce<GameResult | undefined>((a, b) => (a && a.score >= b.score ? a : b), undefined);
  // played to the end it counts with a single one: two hard puzzles can take five minutes
  if (answersIn(report) < (finished ? 1 : MIN_ANSWERS)) return { xp: 0, events: [], prev, best, record: false };

  const counts = finished || mode === 'practice';
  const minutes = Math.min(MAX_MINUTES, finished ? Math.ceil(seconds / 60) : Math.floor(seconds / 60));
  const xp = Math.max(minutes, counts ? 1 : 0) * XP.gameMinute;
  const food = finished ? nextFood(s.stats.days[dayKey(at)]?.foods ?? [], studyDayNum(at)) : undefined;
  // nothing could be judged yet: the practice counts, but it has no score
  if (counts && report.n) {
    s.addGame(id, {
      at,
      mode,
      score: report.score,
      ok: report.ok,
      n: report.n,
      ...(report.rt !== undefined && { rt: Math.round(report.rt) }),
      seconds: Math.round(seconds),
      variant,
      ...(paused && { paused }),
      ...(report.parts && { parts: report.parts }),
    });
  }
  const events = s.recordActivity({ module: 'game', xp, seconds, n: counts ? 1 : 0, food, at });
  return { xp, events, food, prev, best, record: counts && !!best && report.score > best.score };
}
