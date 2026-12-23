import { describe, expect, it } from 'vitest';
import type { DayStats } from '../types/state';
import { emptyStats, levelFor, liveStreak, normDay, touchStreak } from './gamify';
import { addDays } from './dates';

const q = (): DayStats => normDay({ qualified: true });

describe('streak', () => {
  it('starts, extends, and counts a day once', () => {
    let s = emptyStats().streak;
    const days: Record<string, DayStats> = {};
    for (const d of ['2026-12-21', '2026-12-22', '2026-12-23']) {
      days[d] = q();
      ({ streak: s } = touchStreak(s, days, d));
    }
    expect(s.current).toBe(3);
    expect(touchStreak(s, days, '2026-12-23').events).toEqual([]);
  });
  it('bridges missed days with protections, then starts again without punishing the best', () => {
    let s = { ...emptyStats().streak, current: 9, longest: 9, lastDay: '2026-12-15', freezes: 1, weekChecked: '2026-12-07' };
    expect(liveStreak(s, {}, '2026-12-17')).toEqual({ current: 9, doneToday: false, freezes: 1 });
    const r = touchStreak(s, {}, '2026-12-17');
    expect(r.streak).toMatchObject({ current: 10, freezes: 0, frozenDays: ['2026-12-16'] });
    s = r.streak as typeof s;
    expect(liveStreak(s, {}, '2026-12-19').current).toBe(0);
    const again = touchStreak(s, {}, '2026-12-20');
    expect(again.streak).toMatchObject({ current: 1, longest: 10 });
  });
  it('shows what the next exercise will say: a week that just ended has earned a protection', () => {
    const days: Record<string, DayStats> = {};
    let s = { ...emptyStats().streak, freezes: 0 };
    for (let i = 0; i < 6; i++) {
      const d = addDays('2026-12-14', i); // Monday to Saturday
      days[d] = q();
      ({ streak: s } = touchStreak(s, days, d));
    }
    const monday = '2026-12-21';
    expect(liveStreak(s, days, monday)).toEqual({ current: 6, doneToday: false, freezes: 1 });
    expect(s.freezes).toBe(0); // looking changes nothing
    expect(touchStreak(s, days, monday).streak.current).toBe(7);
    expect(liveStreak(s, days, addDays(monday, 1)).current).toBe(0);
  });
  it('a full week earns one protection, once, up to two', () => {
    const days: Record<string, DayStats> = {};
    let s = { ...emptyStats().streak, freezes: 0 };
    for (let i = 0; i < 28; i++) {
      const d = addDays('2026-11-02', i); // a Monday
      days[d] = q();
      ({ streak: s } = touchStreak(s, days, d));
    }
    expect(s.current).toBe(28);
    expect(s.freezes).toBe(2);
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
