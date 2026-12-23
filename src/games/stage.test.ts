import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Stage, Stopped } from './stage';

beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] }));
afterEach(() => void vi.useRealTimers());
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe('stage', () => {
  it('waits, takes the first answer only and measures its time', async () => {
    const t = new Stage();
    t.begin();
    const log: unknown[] = [];
    const run = t.trial(async () => {
      await t.wait(500);
      log.push(await t.answer(3000));
      log.push(await t.answer(1000));
    });
    expect(t.give('too early')).toBe(false);
    await pass(500);
    await pass(420);
    expect(t.give('a')).toBe(true);
    expect(t.give('b')).toBe(false);
    await pass(1000);
    await run;
    expect(log).toEqual([{ value: 'a', rt: 420 }, undefined]);
  });

  it('plays a trial again after the app was in the background, and gives its time back', async () => {
    const t = new Stage();
    t.begin();
    const runs: boolean[] = [];
    let at = 0;
    const done = t.trial(async () => void (await t.wait(100))).then(() =>
      t.trial(async (again) => {
        runs.push(again);
        await t.wait(1000);
        at = t.now();
      }),
    );
    await pass(100);
    await pass(600);
    t.pause();
    expect(t.getView()).toMatchObject({ paused: true, broken: true });
    await pass(60_000);
    expect(runs).toEqual([false]);
    t.resume();
    await pass(0);
    expect(t.getView().card).toEqual({ n: 3, text: '이어서 할게요' });
    await pass(3000);
    expect(t.getView().card).toBeNull();
    expect(runs).toEqual([false, true]);
    await pass(1000);
    await done;
    expect(at).toBeCloseTo(1100, 0);
  });

  it('hold: a puzzle goes on where it was', async () => {
    const t = new Stage();
    t.begin();
    let got: unknown;
    const done = t.trial(async () => void (got = await t.answer(5000)), { hold: true });
    await pass(2000);
    t.pause();
    expect(t.give('hidden')).toBe(false);
    await pass(30_000);
    t.resume();
    await pass(1000);
    t.give('x');
    await done;
    expect(got).toEqual({ value: 'x', rt: 3000 });
  });

  it('a countdown starts again after a pause; a second pause during it is fine', async () => {
    const t = new Stage();
    t.begin();
    let over = false;
    const done = t.countdown('시작').then(() => (over = true));
    await pass(1500);
    expect(t.getView().card?.n).toBe(2);
    t.pause();
    await pass(5000);
    t.resume();
    await pass(1000);
    expect(t.getView().card?.n).toBe(2);
    t.pause();
    t.resume();
    await pass(2999);
    expect(over).toBe(false);
    await pass(2);
    await done;
    expect(over).toBe(true);
  });

  it('leaving ends the script, also while it is paused, and the stage can be used again', async () => {
    const t = new Stage();
    t.begin();
    const a = t.trial(() => t.wait(1000));
    const gone = expect(a).rejects.toBeInstanceOf(Stopped);
    t.stop();
    await gone;
    t.begin();
    const b = t.trial(() => t.wait(1000));
    const gone2 = expect(b).rejects.toBeInstanceOf(Stopped);
    t.pause();
    await pass(0);
    t.stop();
    await gone2;
    t.begin();
    const c = t.trial(async () => 7);
    expect(await c).toBe(7);
    expect(t.getView()).toMatchObject({ running: true, paused: false, broken: false });
  });

  it('refuses to wait outside a trial', async () => {
    const t = new Stage();
    t.begin();
    await expect(t.wait(10)).rejects.toThrow(/trial/);
  });

  it('runs faster for tests', async () => {
    const t = new Stage(10);
    t.begin();
    let rt = 0;
    const done = t.trial(async () => void (rt = (await t.answer(9000))!.rt));
    await pass(300);
    t.give(1);
    await done;
    expect(rt).toBeCloseTo(3000, 0);
  });
});
