// The clock of the player (pure). It runs only while a question is being thought about and the page is in
// front, and hands its time over in small pieces so that a killed app loses at most a few seconds.
import { Stopwatch } from '../../lib/stopwatch';

/** longest time (s) that is only in memory */
export const FLUSH_EVERY = 10;

/** `book` gets the time spent on a question since the last piece. */
export class RunClock {
  private watch: Stopwatch;
  private qid: string | null = null;
  private front = false;
  private book: (qid: string, sec: number) => void;
  private listeners = new Set<() => void>();

  constructor(book: (qid: string, sec: number) => void, now?: () => number) {
    this.book = book;
    this.watch = new Stopwatch(now);
  }

  /** seconds not handed over yet */
  get live(): number {
    return this.watch.seconds;
  }
  get running(): boolean {
    return this.watch.running;
  }

  /** The question on the clock; null = it stands still (solution on screen, no question). */
  time(qid: string | null): void {
    if (qid === this.qid) return;
    this.flush();
    this.qid = qid;
    this.sync();
  }

  /** The page went to the front or to the background. */
  setFront(front: boolean): void {
    this.front = front;
    this.sync();
    if (!front) this.flush();
  }

  flush(): void {
    const sec = this.watch.seconds;
    this.watch.reset();
    if (this.qid && sec > 0) this.book(this.qid, sec);
    this.emit();
  }

  /** Call a few times per second. */
  tick(): void {
    if (this.live >= FLUSH_EVERY) this.flush();
    else this.emit();
  }

  subscribe = (cb: () => void): (() => void) => {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  };

  private sync(): void {
    if (this.qid && this.front) this.watch.start();
    else this.watch.pause();
  }
  private emit(): void {
    for (const cb of this.listeners) cb();
  }
}

/** 75.9 → "1:15" (never ahead of the real time), counting down: 75.1 → "1:16" so that 0:00 means over. */
export function clockText(sec: number, down = false): string {
  const s = Math.max(0, down ? Math.ceil(sec) : Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** What the top bar says under the time of one question. */
export function paceText(sec: number, target: number): { over: boolean; text: string } {
  const over = Math.floor(sec) - target;
  return over > 0 ? { over: true, text: `목표 +${clockText(over)}` } : { over: false, text: `목표 ${clockText(target)}` };
}

const NOTICES = [300, 60];

/** The notice (seconds left) that is due when the time left went from `before` to `now`; short sets get only the last one. */
export function noticeFor(before: number, now: number, limit: number): number | null {
  return NOTICES.find((n) => before > n && now <= n && now > 0 && limit >= n * 2) ?? null;
}
