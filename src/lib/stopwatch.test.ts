import { describe, expect, it } from 'vitest';
import { Stopwatch } from './stopwatch';

describe('Stopwatch', () => {
  it('counts only while it runs', () => {
    let t = 0;
    const w = new Stopwatch(() => t);
    w.start();
    t = 5000;
    w.pause();
    t = 60_000;
    expect(w.seconds).toBe(5);
    w.start();
    t = 62_000;
    expect(w.seconds).toBe(7);
    w.reset(3);
    t = 63_000;
    expect(w.seconds).toBe(4);
  });
});
