// The only place where the alphabet trainer writes records. Every answer is booked at once (letter, XP, time), so
// nothing is lost when iOS closes the app in the middle; the end of the session adds the snack and the sprint result.
// Callers write to disk with `void persistNow()` right after booking.
import type { StreakEvent } from '../types/state';
import { useStore } from '../state/store';
import { dayKey, studyDayNum } from '../lib/dates';
import { XP } from '../lib/gamify';
import { nextFood } from '../pet/foods';
import type { Answer } from './session';

/** answers a session needs for a snack */
export const FOOD_MIN = 10;

/** What one session has booked so far. */
export interface AbcBooking {
  n: number;
  ok: number;
  xp: number;
  /** seconds booked */
  sec: number;
  events: StreakEvent[];
  food?: string;
  /** set by bookAbc: nothing is booked after it */
  done: boolean;
  /** a sprint better than every earlier one */
  newBest: boolean;
  /** the best before this sprint */
  prevBest?: number;
}

export const newBooking = (): AbcBooking => ({ n: 0, ok: 0, xp: 0, sec: 0, events: [], done: false, newBest: false });

/** Whole seconds since the last booking, without losing the fractions. */
function secondsSince(b: AbcBooking, used: number): number {
  const d = Math.max(0, Math.round(used) - b.sec);
  b.sec += d;
  return d;
}

/** One answer. `used` = seconds of the whole session so far. 1 XP with every fourth right answer. */
export function bookLetter(b: AbcBooking, a: Pick<Answer, 'dir' | 'letter' | 'ok' | 'ms'>, used: number): void {
  if (b.done) return;
  const s = useStore.getState();
  b.n += 1;
  if (a.ok) b.ok += 1;
  const xp = a.ok && b.ok % 4 === 0 ? XP.abcPer4 : 0;
  b.xp += xp;
  s.recordLetter(a.dir, a.letter, a.ok, a.ms);
  b.events.push(...s.recordActivity({ module: 'abc', xp, seconds: secondsSince(b, used), n: 1, ok: a.ok ? 1 : 0 }));
}

/** The end of a session, once. `sprint` = key of state.abc.best, for a full 60 seconds only. False = nothing to book. */
export function bookAbc(b: AbcBooking, used: number, sprint?: string): boolean {
  if (b.done || !b.n) return false;
  b.done = true;
  const s = useStore.getState();
  if (sprint && b.ok) {
    b.prevBest = s.abc.best[sprint]?.ok;
    b.newBest = s.recordSprint(sprint, b.ok);
  }
  if (b.n >= FOOD_MIN) b.food = nextFood(s.stats.days[dayKey()]?.foods ?? [], studyDayNum());
  b.events.push(...s.recordActivity({ module: 'abc', xp: 0, seconds: secondsSince(b, used), food: b.food }));
  return true;
}
