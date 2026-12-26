// 오답 복습: a wrong question comes back after 1, 3, 7 and 14 study days; right four times in a row = done.
import type { DayKey, QState } from '../types/state';
import { addDays, diffDays } from './dates';

export const STEPS = [1, 3, 7, 14] as const;

export interface Attempt {
  ok: boolean;
  /** 1-based choice, 0 = 모르겠어요 */
  pick: number;
  sec: number;
  at: number;
  /** the question had the numbers of this version (twins.ts) */
  twin?: number;
}

/** Right at first sight. Without a note of the first answer: never answered wrong. */
export const atFirst = (q: QState): boolean => (q.first === undefined ? q.ok === q.n : q.first === 1);

/** The record of a question after one more attempt on study day `today`. */
export function record(prev: QState | undefined, a: Attempt, today: DayKey): QState {
  const past = prev?.twin ?? prev?.past;
  const next: QState = {
    n: (prev?.n ?? 0) + 1,
    ok: (prev?.ok ?? 0) + (a.ok ? 1 : 0),
    first: (prev ? atFirst(prev) : a.ok) ? 1 : 0,
    firstSec: prev ? (prev.firstSec ?? prev.sec) : Math.max(0, Math.round(a.sec)),
    firstPick: prev ? (prev.firstPick ?? prev.pick) : a.pick,
    last: a.ok ? 1 : 0,
    at: a.at,
    sec: Math.max(0, Math.round(a.sec)),
    pick: a.pick,
    ...(a.twin ? { twin: a.twin } : past && { past }),
  };
  if (!a.ok) return { ...next, box: 0, due: addDays(today, STEPS[0]) };
  if (prev?.box === undefined) return next;
  // right again before it was due (e.g. straight after the mistake): keeps its place in the schedule
  if (prev.due && diffDays(today, prev.due) > 0) return { ...next, box: prev.box, due: prev.due };
  const box = prev.box + 1;
  return box >= STEPS.length ? next : { ...next, box, due: addDays(today, STEPS[box]) };
}

export const inReview = (q: QState | undefined): boolean => q?.box !== undefined;
export const isDue = (q: QState | undefined, today: DayKey): boolean => q?.due !== undefined && diffDays(q.due, today) >= 0;
