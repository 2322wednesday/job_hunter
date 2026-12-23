import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bookAbc, bookLetter, newBooking } from './booking';
import { initialState, useStore } from '../state/store';
import { dayKey } from '../lib/dates';

vi.mock('../lib/storage', () => ({
  createSaver: () => ({ schedule() {}, flush: async () => undefined, cancel() {} }),
  loadState: async () => null,
  clearState: async () => undefined,
  requestPersistence: async () => true,
}));

const day = () => useStore.getState().stats.days[dayKey()];
/** n answers, one per 1.4 s, the first `wrong` of them wrong */
function session(n: number, wrong = 0) {
  const b = newBooking();
  for (let i = 0; i < n; i++) bookLetter(b, { dir: 'a2n', letter: 'Q', ok: i >= wrong, ms: 1400 }, (i + 1) * 1.4);
  return b;
}

beforeEach(() => useStore.setState({ ...initialState(), hydrated: true }));

describe('bookAbc', () => {
  it('books every answer at once and the end once', () => {
    const b = session(20, 2);
    expect(useStore.getState().abc.letters['a2n:Q']).toMatchObject({ n: 20, ok: 18, ms: 1400 });
    expect(bookAbc(b, 28)).toBe(true);
    expect(bookAbc(b, 40)).toBe(false);
    bookLetter(b, { dir: 'a2n', letter: 'Q', ok: true, ms: 1 }, 41);
    expect(day()).toMatchObject({ n: { abc: 20 }, ok: { abc: 18 }, xp: { abc: 4 }, seconds: { abc: 28 }, sessions: 1, qualified: true });
    expect(day().foods).toEqual([b.food]);
    expect(b.xp).toBe(4);
    expect(b.events.map((e) => e.type)).toEqual(['started']);
    expect(useStore.getState().stats.totalXp).toBe(4);
  });

  it('keeps how surely the letter was right lately next to the tallies', () => {
    const recent = () => useStore.getState().abc.letters['a2n:Q'].recent;
    session(1, 1);
    const wrong = recent();
    session(3);
    expect(useStore.getState().abc.letters['a2n:Q']).toMatchObject({ n: 4, ok: 3 });
    expect(wrong).toBeCloseTo(0.45);
    expect(recent()).toBeGreaterThan(0.75);
  });

  it('keeps the answers of a short session but gives no snack', () => {
    const b = session(9);
    bookAbc(b, 13);
    expect(b.food).toBeUndefined();
    expect(day()).toMatchObject({ n: { abc: 9 }, xp: { abc: 2 }, sessions: 0, foods: [] });
  });

  it('books nothing without an answer', () => {
    expect(bookAbc(newBooking(), 30, 'a2n:choice')).toBe(false);
    expect(day()).toBeUndefined();
  });

  it('keeps the best sprint', () => {
    const first = session(12);
    bookAbc(first, 60, 'a2n:choice');
    expect(first).toMatchObject({ newBest: true, prevBest: undefined });
    const worse = session(11);
    bookAbc(worse, 60, 'a2n:choice');
    expect(worse).toMatchObject({ newBest: false, prevBest: 12 });
    const none = session(3, 3);
    bookAbc(none, 60, 'n2a:type');
    expect(useStore.getState().abc.best).toMatchObject({ 'a2n:choice': { ok: 12 } });
    expect(useStore.getState().abc.best['n2a:type']).toBeUndefined();
  });
});
