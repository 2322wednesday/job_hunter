// The clock of a game and the runner of its script. A game is one async function: show something, wait, take
// an answer, go on. Waiting stands still while the app is in the background, and a trial that was cut off by a
// call or the lock screen is played again from its start: half a memory trial is worth nothing.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { PlayReport } from './types';

/** The learner left the game. Scripts never catch this. */
export class Stopped extends Error {}
class Interrupted extends Error {}

/** What the bar at the top shows. */
export interface Hud {
  /** "2라운드 · 상대 입장" */
  label?: string;
  step?: number;
  of?: number;
  /** right answers so far (연습 only) */
  right?: number;
  /** play time (Stage.now) at which the bar is empty, and its full length in ms */
  endsAt?: number;
  total?: number;
  /** ms left, while the clock of a round stands still (연습: the learner reads a solution) */
  frozen?: number;
  /** show the time left in words, for rounds of a minute or more */
  clock?: boolean;
}

export interface StageView {
  running: boolean;
  paused: boolean;
  /** it was paused at least once since begin() */
  broken: boolean;
  /** countdown (n > 0) or a card between two rounds (n = 0) */
  card: { n: number; text: string } | null;
  hud: Hud;
}

export interface Given<T> {
  value: T;
  /** ms since the answer window opened */
  rt: number;
}

interface Wait {
  due: number;
  done: () => void;
  fail: (e: Error) => void;
}

const IDLE: StageView = { running: false, paused: false, broken: false, card: null, hud: {} };

export class Stage {
  /** for the test bot (scripts/play.mjs), never shown: the right answer of the open window (an array = several
   *  values one after another), and a wrong one (or a function that makes one) */
  key: unknown;
  wrong: unknown;
  /** report on what was played so far, for leaving early; set by the script */
  partial: (() => PlayReport) | null = null;

  private view = IDLE;
  private listeners = new Set<() => void>();
  private waits = new Set<Wait>();
  private take: ((value: unknown) => void) | null = null;
  private wake: { go: () => void; fail: (e: Error) => void } | null = null;
  private handle: ReturnType<typeof setTimeout> | undefined;
  private sum = 0;
  private from: number | null = null;
  private inTrial = false;
  private hold = false;
  private speed: number;

  /** `speed` > 1 is for tests: the whole game runs that much faster */
  constructor(speed = 1) {
    this.speed = speed;
  }

  // ---------------------------------------------------------------- for the shell
  subscribe = (cb: () => void): (() => void) => {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  };
  getView = (): StageView => this.view;

  begin(): void {
    this.stop();
    this.sum = 0;
    this.from = performance.now();
    this.set({ ...IDLE, running: true });
  }

  /** Ends the running script: all its promises fail with Stopped. */
  stop(): void {
    clearTimeout(this.handle);
    this.sum = this.now();
    this.from = null;
    this.key = this.wrong = undefined;
    this.partial = null;
    this.set({ ...this.view, running: false, paused: false, card: null });
    this.failAll(new Stopped());
    this.wake?.fail(new Stopped());
    this.wake = null;
  }

  pause(): void {
    if (!this.view.running || this.view.paused) return;
    this.sum = this.now();
    this.from = null;
    clearTimeout(this.handle);
    this.set({ ...this.view, paused: true, broken: true });
    if (!this.hold) this.failAll(new Interrupted());
  }

  resume(): void {
    if (!this.view.paused) return;
    this.from = performance.now();
    this.set({ ...this.view, paused: false });
    this.arm();
    const { wake } = this;
    this.wake = null;
    wake?.go();
  }

  /** An answer from a button. False when no answer is wanted now. */
  give(value: unknown): boolean {
    if (!this.take || this.view.paused) return false;
    this.take(value);
    return true;
  }
  get open(): boolean {
    return !!this.take && !this.view.paused;
  }

  // ---------------------------------------------------------------- for the script
  /** ms of play: stands still while paused, and goes back when a trial is played again. */
  now(): number {
    return this.sum + (this.from === null ? 0 : (performance.now() - this.from) * this.speed);
  }

  /** Only inside trial(). */
  wait(ms: number): Promise<void> {
    return new Promise((done, fail) => void this.add(ms, done, fail));
  }

  /** Opens the answer window: the first give() counts; undefined when `ms` are over. Only inside trial(). */
  answer<T>(ms = Infinity): Promise<Given<T> | undefined> {
    return new Promise((done, fail) => {
      const at = this.now();
      const w = this.add(ms, () => {
        this.take = null;
        done(undefined);
      }, fail);
      if (!w) return;
      this.take = (value) => {
        this.take = null;
        this.waits.delete(w);
        this.arm();
        done({ value: value as T, rt: Math.max(0, this.now() - at) });
      };
    });
  }

  /**
   * Plays one trial. When the app was left meanwhile, the trial runs again (`again` = true) after 계속하기 and a
   * countdown, and the time it had used is given back. `hold`: long puzzles just go on where they were.
   */
  async trial<T>(run: (again: boolean) => Promise<T>, { hold = false } = {}): Promise<T> {
    const start = this.now();
    for (let again = false; ; again = true) {
      this.inTrial = true;
      this.hold = hold;
      try {
        return await run(again);
      } catch (e) {
        if (!(e instanceof Interrupted)) throw e;
      } finally {
        this.inTrial = false;
        this.hold = false;
      }
      await this.countdown('이어서 할게요');
      this.rewind(start);
    }
  }

  /** 3-2-1 with a line that says what comes. */
  countdown(text: string): Promise<void> {
    return this.cards([3, 2, 1].map((n) => ({ n, text, ms: 1000 })));
  }

  /** A card between two rounds. */
  card(text: string, ms = 1600): Promise<void> {
    return this.cards([{ n: 0, text, ms }]);
  }

  hud(patch: Hud): void {
    this.set({ ...this.view, hud: { ...this.view.hud, ...patch } });
  }

  // ----------------------------------------------------------------
  private async cards(list: { n: number; text: string; ms: number }[]): Promise<void> {
    for (let i = 0; i < list.length; ) {
      const { n, text, ms } = list[i];
      try {
        await this.resumed();
        this.set({ ...this.view, card: { n, text } });
        this.inTrial = true;
        await this.wait(ms);
        i++;
      } catch (e) {
        if (!(e instanceof Interrupted)) throw e;
        i = 0;
      } finally {
        this.inTrial = false;
      }
    }
    this.set({ ...this.view, card: null });
  }

  private rewind(to: number): void {
    this.sum = to;
    if (this.from !== null) this.from = performance.now();
    this.arm();
  }

  private resumed(): Promise<void> {
    if (!this.view.running) return Promise.reject(new Stopped());
    if (!this.view.paused) return Promise.resolve();
    return new Promise((go, fail) => (this.wake = { go, fail }));
  }

  private add(ms: number, done: () => void, fail: (e: Error) => void): Wait | null {
    if (!this.view.running) fail(new Stopped());
    else if (!this.inTrial) fail(new Error('wait() and answer() belong into trial()'));
    else if (this.view.paused && !this.hold) fail(new Interrupted());
    else {
      const w = { due: this.now() + ms, done, fail };
      this.waits.add(w);
      this.arm();
      return w;
    }
    return null;
  }

  private arm(): void {
    clearTimeout(this.handle);
    if (this.from === null) return;
    const next = Math.min(...[...this.waits].map((w) => w.due));
    if (Number.isFinite(next)) this.handle = setTimeout(() => this.tick(), Math.max(0, (next - this.now()) / this.speed));
  }

  private tick(): void {
    const now = this.now() + 1; // a timer may come a fraction of a millisecond early
    for (const w of [...this.waits].filter((x) => x.due <= now).sort((a, b) => a.due - b.due)) if (this.waits.delete(w)) w.done();
    this.arm();
  }

  private failAll(e: Error): void {
    const all = [...this.waits];
    this.waits.clear();
    this.take = null;
    for (const w of all) w.fail(e);
  }

  private set(view: StageView): void {
    this.view = view;
    for (const cb of this.listeners) cb();
  }
}

export const useStage = (t: Stage): StageView => useSyncExternalStore(t.subscribe, t.getView, t.getView);

/** Runs the script of a game while the component is mounted; `onDone` gets its report once. */
export function useScript(t: Stage, script: () => Promise<PlayReport>, onDone: (r: PlayReport) => void): void {
  const now = useRef({ script, onDone });
  useEffect(() => {
    now.current = { script, onDone };
  });
  useEffect(() => {
    let live = true;
    // begins a moment later: StrictMode mounts, unmounts and mounts again in one go, and a script that was
    // already running would go on beside the second one
    void Promise.resolve()
      .then(() => {
        if (!live) return;
        t.begin();
        return now.current.script();
      })
      .then(
        (r) => void (live && r && now.current.onDone(r)),
        (e: unknown) => {
          if (live && !(e instanceof Stopped)) setTimeout(() => { throw e; });
        },
      );
    return () => {
      live = false;
      t.stop();
    };
  }, [t]);
}
