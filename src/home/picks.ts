// The picks of the day (plan.ts) survive iOS closing the app. Not part of the records: losing them only means
// that the day is planned again.
import type { Picks } from './plan';

const KEY = 'job-hunter:plan:v1';

export function loadPicks(): Picks | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Picks | null;
    return p && typeof p.day === 'string' && typeof p.review === 'number' ? p : null;
  } catch {
    return null;
  }
}

/** After the records were replaced (backup): the day is planned again. */
export function forgetPicks(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing kept */
  }
}

export function savePicks(p: Picks): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* planned again next time */
  }
}
