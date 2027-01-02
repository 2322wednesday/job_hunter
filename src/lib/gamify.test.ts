import { describe, expect, it } from 'vitest';
import { emptyStats, levelFor, liveStreak, touchStreak } from './gamify';
import { addDays } from './dates';

describe('streak', () => {
  it('starts, extends, and counts a day once', () => {
    let s = emptyStats().streak;
    for (const d of ['2026-12-21', '2026-12-22', '2026-12-23']) {
      ({ streak: s } = touchStreak(s, d));
    }
    expect(s.current).toBe(3);
    expect(touchStreak(s, '2026-12-23').events).toEqual([]);
  });
  it('bridges missed days with protections, then starts again without punishing the best', () => {
    let s = { ...emptyStats().streak, current: 7, longest: 7, lastDay: '2026-12-15', freezes: 1 };
    expect(liveStreak(s, '2026-12-17')).toEqual({ current: 7, doneToday: false, freezes: 1 });
    const r = touchStreak(s, '2026-12-17');
    expect(r.streak).toMatchObject({ current: 8, freezes: 0, frozenDays: ['2026-12-16'] });
    s = r.streak as typeof s;
    expect(liveStreak(s, '2026-12-19').current).toBe(0);
    const again = touchStreak(s, '2026-12-20');
    expect(again.streak).toMatchObject({ current: 1, longest: 8 });
  });
  it('earns a protection on every fifth day itself, whatever weekday it began, up to two', () => {
    for (let k = 0; k < 7; k++) {
      let s = emptyStats().streak;
      const earned: number[] = [];
      for (let i = 0; i < 15; i++) {
        const r = touchStreak(s, addDays('2026-12-28', k + i));
        s = r.streak;
        if (r.events.some((e) => e.type === 'freeze-earned')) earned.push(i + 1);
      }
      expect(earned).toEqual([5]); // it began with one
      expect(s).toMatchObject({ current: 15, freezes: 2 });
    }
  });
  it('a given one may lie above two and is not lost', () => {
    const s = { ...emptyStats().streak, current: 4, lastDay: '2026-12-31', freezes: 3 };
    expect(touchStreak(s, '2027-01-01').streak).toMatchObject({ current: 5, freezes: 3 });
  });
});

describe('levels', () => {
  it('follow 50·n·(n−1)', () => {
    expect(levelFor(0)).toEqual({ level: 1, into: 0, need: 100 });
    expect(levelFor(100).level).toBe(2);
    expect(levelFor(999).level).toBe(4);
    expect(levelFor(1000)).toEqual({ level: 5, into: 0, need: 500 });
  });
});
