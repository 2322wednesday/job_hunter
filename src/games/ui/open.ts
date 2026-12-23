// A play that is cut off for good: iOS closes the app in the background, or the page is reloaded. What was answered
// so far is noted when the app leaves the screen and booked when the app opens again.
import type { PlayReport } from '../types';
import { answersIn, bookGame, MIN_ANSWERS, type Played } from '../booking';
import { gameOf } from '../registry';
import { persistNow } from '../../state/store';
import { toast } from '../../components/ui';

const KEY = 'job-hunter:game-open';

export function noteOpen(p: Played): void {
  if (answersIn(p.report) < MIN_ANSWERS) return forgetOpen();
  const { review: _, facts: __, advice: ___, ...report } = p.report; // pictures cannot be stored
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...p, report, at: p.at ?? Date.now() }));
  } catch {
    /* no storage: the play is lost only if the app is closed now */
  }
}

export function forgetOpen(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing was noted either */
  }
}

/** A play that was left without a result page: booked, and said in one line. */
export function bookLeft(p: Played): void {
  const { xp } = bookGame(p);
  void persistNow();
  if (xp) toast(p.mode === 'practice' ? `여기까지 한 연습을 기록했어요 · +${xp} XP` : `실전 기록은 남기지 않았어요 · +${xp} XP`);
}

const isReport = (r: unknown): r is PlayReport => {
  const x = r as PlayReport | null;
  return !!x && [x.score, x.ok, x.n].every(Number.isFinite);
};

/** Called when the app opens and by the screens of the games. */
export function recoverOpen(): void {
  let p: Played | null = null;
  try {
    p = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Played | null;
  } catch {
    /* unreadable: dropped below */
  }
  // first, so that nothing can book it a second time
  forgetOpen();
  if (p && gameOf(p.id) && (p.mode === 'practice' || p.mode === 'real') && typeof p.variant === 'string' && Number.isFinite(p.seconds) && isReport(p.report))
    bookLeft({ ...p, finished: false, paused: true, at: Number.isFinite(p.at) ? Math.min(p.at!, Date.now()) : undefined });
}
