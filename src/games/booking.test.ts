import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bookGame, type Played } from './booking';
import { fillOptions, formatScore, gameOf, GAMES, leastRecentGame } from './registry';
import { initialState, useStore } from '../state/store';

vi.mock('../lib/storage', () => ({
  createSaver: () => ({ schedule() {}, flush: async () => undefined, cancel() {} }),
  loadState: async () => null,
  clearState: async () => undefined,
  requestPersistence: async () => true,
}));

const play = (p: Partial<Played> = {}): Played => ({
  id: 'nback',
  mode: 'practice',
  variant: '2번째 전',
  report: { score: 80, ok: 16, n: 20, rt: 812.4 },
  seconds: 95,
  finished: true,
  paused: false,
  ...p,
});

beforeEach(() => useStore.setState({ ...initialState(), hydrated: true }));

describe('bookGame', () => {
  it('stores the result, XP per started minute, a snack and the streak', () => {
    const b = bookGame(play());
    const s = useStore.getState();
    expect(s.games.nback).toHaveLength(1);
    expect(s.games.nback[0]).toMatchObject({ mode: 'practice', score: 80, ok: 16, n: 20, rt: 812, seconds: 95, variant: '2번째 전' });
    expect(b).toMatchObject({ xp: 8, record: false });
    expect(b.food).toBeTruthy();
    expect(b.events[0].type).toBe('started');
    expect(s.stats.totalXp).toBe(8);
  });

  it('compares only plays of the same mode and variant', () => {
    bookGame(play());
    bookGame(play({ mode: 'real', report: { score: 95, ok: 19, n: 20 } }));
    bookGame(play({ variant: '3번째 전', report: { score: 99, ok: 19, n: 20 } }));
    const b = bookGame(play({ report: { score: 85, ok: 17, n: 20 } }));
    expect(b).toMatchObject({ record: true, prev: { score: 80 }, best: { score: 80 } });
  });

  it('an unfinished 실전 run leaves no result but keeps the XP of its full minutes', () => {
    const b = bookGame(play({ mode: 'real', finished: false, seconds: 130 }));
    expect(useStore.getState().games.nback).toBeUndefined();
    expect(b).toMatchObject({ xp: 8, food: undefined });
    expect(useStore.getState().stats.streak.current).toBe(0);
  });

  it('a look around counts nothing', () => {
    expect(bookGame(play({ finished: false, report: { score: 100, ok: 2, n: 2 } })).xp).toBe(0);
    expect(bookGame(play({ report: { score: 0, ok: 0, n: 0 } })).xp).toBe(0);
    expect(useStore.getState().games.nback).toBeUndefined();
  });

  it('a play to the end counts with a single answer: two hard puzzles can take five minutes', () => {
    const b = bookGame(play({ id: 'path', mode: 'real', variant: '실전', report: { score: 1, ok: 1, n: 1 }, seconds: 300 }));
    expect(b.xp).toBe(20);
    expect(useStore.getState().games.path).toHaveLength(1);
  });

  it('answers that could not be judged yet count as practice, but leave no result of 0%', () => {
    const left = { score: 0, ok: 0, n: 0, answered: 12 };
    const b = bookGame(play({ id: 'potion', finished: false, report: left, seconds: 50 }));
    expect(b.xp).toBe(4);
    expect(useStore.getState().games.potion).toBeUndefined();
    expect(useStore.getState().stats.streak.current).toBe(1);
    expect(bookGame(play({ id: 'potion', finished: false, report: { ...left, answered: 2 } })).xp).toBe(0);
  });

  it('caps the XP of one game', () => {
    expect(bookGame(play({ seconds: 3600 })).xp).toBe(40);
  });
});

describe('registry', () => {
  it('has nine games in three groups with loadable modules', async () => {
    expect(GAMES).toHaveLength(9);
    expect(new Set(GAMES.map((g) => g.id)).size).toBe(9);
    for (const group of ['기억', '인지', '분석']) expect(GAMES.filter((g) => g.group === group)).toHaveLength(3);
    for (const g of GAMES) {
      const m = (await g.load()).default;
      for (const o of m.options) expect(o.choices.map((c) => c.value)).toContain(o.start);
      expect(m.options.length).toBeLessThanOrEqual(3);
      expect(m.variant(fillOptions(m.options, {}), 'practice')).toBeTruthy();
    }
  });

  it('suggests the game that rested longest', () => {
    const r = (at: number) => [{ at, mode: 'practice' as const, score: 1, ok: 1, n: 1, seconds: 1 }];
    expect(leastRecentGame({}).id).toBe(GAMES[0].id);
    expect(leastRecentGame(Object.fromEntries(GAMES.map((g, i) => [g.id, r(100 - i)]))).id).toBe(GAMES[8].id);
  });

  it('formats scores and repairs options', () => {
    expect(formatScore(gameOf('path')!, 5.5)).toBe('5.5점');
    const defs = [{ key: 'pace', label: '속도', start: 'slow', choices: [{ value: 'slow', label: '천천히' }, { value: 'real', label: '실전' }] }];
    expect(fillOptions(defs, { pace: 'hyper', junk: '1' })).toEqual({ pace: 'slow' });
  });
});
