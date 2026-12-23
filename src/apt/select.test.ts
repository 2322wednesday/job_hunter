import { describe, expect, it } from 'vitest';
import type { AptRun, QState } from '../types/state';
import { fakeLib, many } from '../test/fixtures';
import { drawSet, pool, withRun } from './select';

const today = '2026-12-23';
const st = (p: Partial<QState> = {}): QState => ({ n: 1, ok: 1, last: 1, at: 1000, sec: 30, pick: 2, ...p });
const rec = (q: Record<string, QState> = {}, marks: Record<string, number> = {}) => ({ q, marks });
/** repeatable "random" numbers */
const seeded = () => {
  let x = 7;
  return () => (x = (x * 16807) % 2147483647) / 2147483647;
};

describe('pool', () => {
  const lib = fakeLib([...many(3, { sub: '농도' }), ...many(2, { sub: '확률' }, 'tt-b'), ...many(2, { type: 'read' }, 'tt-c')]);
  it('filters by type, sub, pack and status', () => {
    expect(pool({}, lib, rec(), today)).toHaveLength(7);
    expect(pool({ types: ['calc'], subs: ['확률'] }, lib, rec(), today).map((x) => x.id)).toEqual(['tt-b-01', 'tt-b-02']);
    expect(pool({ packs: ['other'] }, lib, rec(), today)).toHaveLength(0);
    const r = rec({ 'tt-a-01': st({ last: 0, box: 0, due: today }), 'tt-a-02': st({ box: 1, due: '2026-12-30' }) }, { 'tt-c-01': 1 });
    expect(pool({ status: 'due' }, lib, r, today).map((x) => x.id)).toEqual(['tt-a-01']);
    expect(pool({ status: 'wrong' }, lib, r, today).map((x) => x.id)).toEqual(['tt-a-01', 'tt-a-02']);
    expect(pool({ status: 'new', types: ['calc'] }, lib, r, today)).toHaveLength(3);
    expect(pool({ status: 'marked' }, lib, r, today).map((x) => x.id)).toEqual(['tt-c-01']);
  });
});

describe('withRun', () => {
  const lib = fakeLib(many(6));
  const run = (p: Partial<AptRun> = {}) =>
    ({ qids: ['tt-a-01', 'tt-a-02', 'tt-a-03', 'gone'], startedAt: 5, answers: { 'tt-a-01': { pick: 2, sec: 9 }, 'tt-a-02': { pick: 0, sec: 9 }, 'tt-a-03': { pick: null, sec: 9 }, gone: { pick: 1, sec: 9 } }, ...p }) as unknown as AptRun;
  it('counts the open answers of an unfinished set as solved, and only those', () => {
    const q = withRun({}, run(), lib, today);
    expect(Object.keys(q)).toEqual(['tt-a-01', 'tt-a-02']);
    expect([q['tt-a-01'].last, q['tt-a-02'].last, q['tt-a-02'].due]).toEqual([1, 0, '2026-12-24']);
    expect(drawSet({}, { count: 5, order: 'book' }, lib, rec(q), today).slice(0, 4)).toEqual(['tt-a-03', 'tt-a-04', 'tt-a-05', 'tt-a-06']);
  });
  it('leaves the records alone when everything is booked', () => {
    const q = { 'tt-a-01': st() };
    expect(withRun(q, null, lib, today)).toBe(q);
    expect(withRun(q, run({ done: true }), lib, today)).toBe(q);
    expect(withRun(q, run({ answers: { 'tt-a-01': { pick: 2, sec: 9, ok: true } } }), lib, today)).toBe(q);
  });
});

describe('drawSet', () => {
  it('smart: some due reviews, then unseen questions, no doubles', () => {
    const lib = fakeLib(many(30));
    const q = Object.fromEntries(many(12).map((x) => [x.id, st({ last: 0, box: 0, due: '2026-12-20' })]));
    const set = drawSet({ types: ['calc'] }, { count: 10, order: 'smart' }, lib, rec(q), today, seeded());
    expect(set).toHaveLength(10);
    expect(new Set(set).size).toBe(10);
    expect(set.filter((id) => q[id])).toHaveLength(4);
  });
  it('smart: with nothing new left it takes wrong and long unseen ones first', () => {
    const lib = fakeLib(many(8));
    const q = Object.fromEntries(many(8).map((x, i) => [x.id, st({ last: i === 6 ? 0 : 1, at: 100 - i })]));
    const set = drawSet({}, { count: 5, order: 'smart' }, lib, rec(q), today, seeded());
    expect(set).toContain('tt-a-07');
    expect(set).toContain('tt-a-08');
    expect(set).not.toContain('tt-a-01');
  });
  it('book: goes on with the first unanswered question and wraps around', () => {
    const lib = fakeLib(many(8));
    const seen = (n: number) => rec(Object.fromEntries(many(n).map((x) => [x.id, st()])));
    expect(drawSet({}, { count: 5, order: 'book' }, lib, seen(2), today)).toEqual(['tt-a-03', 'tt-a-04', 'tt-a-05', 'tt-a-06', 'tt-a-07']);
    expect(drawSet({}, { count: 5, order: 'book' }, lib, seen(8), today)[0]).toBe('tt-a-01');
  });
  it('book: reaches every question whatever was solved before, then starts the next round', () => {
    const lib = fakeLib(many(23));
    const q: Record<string, QState> = { 'tt-a-23': st({ at: 1 }) }; // the last one, from a mixed set
    const times: Record<string, number> = {};
    for (let set = 0; set < 9; set++) {
      // a review in between must not move the place in the book
      q['tt-a-02'] = st({ at: 1000 * set + 900 });
      for (const [i, id] of drawSet({}, { count: 5, order: 'book' }, lib, rec(q), today).entries()) {
        times[id] = (times[id] ?? 0) + 1;
        q[id] = st({ at: 1000 * (set + 1) + i });
      }
      if (set === 4) expect(Object.keys(q)).toHaveLength(23);
    }
    expect(Math.max(...Object.values(times))).toBeLessThanOrEqual(2);
  });
  it('book: several types take turns, the ones that rested first', () => {
    const lib = fakeLib([...many(9), ...many(9, { type: 'data' }, 'tt-d'), ...many(9, { type: 'read' }, 'tt-r')]);
    expect(drawSet({}, { count: 5, order: 'book' }, lib, rec(), today)).toEqual(['tt-a-01', 'tt-d-01', 'tt-r-01', 'tt-a-02', 'tt-d-02']);
    const q = { 'tt-a-01': st({ at: 9 }), 'tt-d-01': st({ at: 5 }) };
    expect(drawSet({}, { count: 5, order: 'book' }, lib, rec(q), today)).toEqual(['tt-r-01', 'tt-d-02', 'tt-a-02', 'tt-r-02', 'tt-d-03']);
  });
  it('book: a new question is never left out for one that was solved', () => {
    const lib = fakeLib([...many(4), ...many(4, { group: 'g1' }, 'tt-g')]);
    const q = Object.fromEntries(many(4).map((x) => [x.id, st()]));
    q['tt-g-01'] = st();
    expect(drawSet({}, { count: 5, order: 'book' }, lib, rec(q), today).slice(0, 3)).toEqual(['tt-g-02', 'tt-g-03', 'tt-g-04']);
  });
  it('smart: with nothing new left, everything that is due comes first', () => {
    const lib = fakeLib(many(30));
    const q = Object.fromEntries(many(30).map((x, i) => [x.id, i < 9 ? st({ at: 5000, box: 1, due: today }) : st({ at: i })]));
    const set = drawSet({}, { count: 10, order: 'smart' }, lib, rec(q), today, seeded());
    expect(set.filter((id) => q[id].due)).toHaveLength(9);
  });
  it('smart: reviews with the same passage stay together, in printed order', () => {
    const lib = fakeLib([...many(20), ...many(4, { group: 'g1' }, 'tt-g')]);
    const q = Object.fromEntries(many(3, {}, 'tt-g').map((x, i) => [x.id, st({ last: 0, box: 0, due: `2026-12-2${2 - i}` })]));
    for (let i = 0; i < 8; i++) {
      const r = seeded();
      for (let k = 0; k < i; k++) r();
      const set = drawSet({}, { count: 10, order: 'smart' }, lib, rec(q), today, r);
      const at = set.indexOf('tt-g-01');
      expect(set.slice(at, at + 3)).toEqual(['tt-g-01', 'tt-g-02', 'tt-g-03']);
    }
  });
  it('keeps questions with shared data next to each other and in order', () => {
    const lib = fakeLib([...many(12), ...many(2, { group: 'g1' }, 'tt-g')]);
    for (let i = 0; i < 5; i++) {
      const r = seeded();
      for (let k = 0; k < i; k++) r();
      const set = drawSet({}, { count: 10, order: 'random' }, lib, rec(), today, r);
      expect(set.length).toBeGreaterThanOrEqual(10);
      expect(set.length).toBeLessThanOrEqual(11);
      const at = set.indexOf('tt-g-01');
      if (at >= 0) expect(set[at + 1]).toBe('tt-g-02');
      else expect(set).not.toContain('tt-g-02');
    }
  });
  it('gives everything when there is less than asked for, and cuts a block that is too large', () => {
    expect(drawSet({}, { count: 10, order: 'smart' }, fakeLib(many(3)), rec(), today)).toHaveLength(3);
    expect(drawSet({}, { count: 5, order: 'book' }, fakeLib(many(9, { group: 'g1' })), rec(), today)).toHaveLength(5);
  });
});
