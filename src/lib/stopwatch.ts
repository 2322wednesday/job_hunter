// Time actually spent looking at a question: stops while the app is in the background (a call, the lock
// screen, another app), so a tunnel or a transfer does not count as thinking time.
export class Stopwatch {
  private sum = 0;
  private from: number | null = null;
  private now: () => number;

  constructor(now: () => number = () => performance.now()) {
    this.now = now;
  }

  get running(): boolean {
    return this.from !== null;
  }
  start(): void {
    this.from ??= this.now();
  }
  pause(): void {
    if (this.from === null) return;
    this.sum += this.now() - this.from;
    this.from = null;
  }
  reset(seconds = 0): void {
    this.sum = seconds * 1000;
    if (this.from !== null) this.from = this.now();
  }
  get seconds(): number {
    return (this.sum + (this.from === null ? 0 : this.now() - this.from)) / 1000;
  }
}
