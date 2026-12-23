import { describe, expect, it } from 'vitest';
import type { DayStats, PersistedState, QState } from '../types/state';
import { addDays, dayStart } from '../lib/dates';
import { normDay } from '../lib/gamify';
import { initialState } from '../state/store';
import { fakeLib, many } from '../test/fixtures';
import { GAMES } from '../games/registry';
import { greeting, planOf, type Plan } from './plan';
import { iosBrowser, shareInPageMenu, shareIsHidden, shareIsOnTop } from './install';

const DAY = '2026-03-10';
const T = dayStart(Date.UTC(2026, 2, 10, 3)) + 3_600_000; // inside the study day
const lib = fakeLib([...many(8), ...many(6, { type: 'data' }, 'tt-b'), ...many(3, { type: 'read' }, 'tt-c')]);
const state = (p: Partial<PersistedState> = {}): PersistedState => ({ ...initialState(), ...p });
const ans = (o: Partial<QState> = {}): QState => ({ n: 1, ok: 1, last: 1, at: T, sec: 60, pick: 2, ...o });
const kinds = (p: Plan) => p.tasks.map((t) => `${t.kind}${t.done ? ' ok' : ''}`);
const task = <K extends string>(p: Plan, k: K) => p.tasks.find((t) => t.kind === k)! as Extract<Plan['tasks'][number], { kind: K }>;
const today = (d: Partial<DayStats>) => ({ ...initialState().stats, days: { [DAY]: normDay(d) } });

describe('planOf', () => {
  it('offers a new learner a type, a game and the alphabet, but no review', () => {
    const p = planOf(state(), lib, DAY);
    expect(kinds(p)).toEqual(['type', 'game', 'abc']);
    expect(task(p, 'type')).toMatchObject({ why: 'new', count: 5, today: 0 });
    expect(task(p, 'game').game.id).toBe(GAMES[0].id);
  });

  it('keeps type and game for the whole day while answers come in, and ticks them', () => {
    const first = planOf(state(), lib, DAY);
    const type = task(first, 'type').type.id;
    const ids = lib.byType.get(type)!;
    const s = state({ q: Object.fromEntries(ids.slice(0, 4).map((id) => [id, ans()])) });
    const mid = planOf(s, lib, DAY, first.picks);
    expect(task(mid, 'type')).toMatchObject({ done: false, today: 4, why: 'new' });
    expect(task(mid, 'type').type.id).toBe(type);

    s.q[ids[4]] = ans({ last: 0, ok: 0, box: 0, due: addDays(DAY, 1) });
    s.games = { [first.picks.game!]: [{ at: T, mode: 'practice', score: 80, ok: 8, n: 10, seconds: 100 }] };
    s.stats = today({ n: { apt: 5, game: 1, abc: 20 } });
    const end = planOf(s, lib, DAY, mid.picks);
    expect(end.picks).toEqual(first.picks);
    expect(kinds(end)).toEqual(['type ok', 'game ok', 'abc ok']);
  });

  it('plans anew the next day and moves done rows down', () => {
    const first = planOf(state(), lib, DAY);
    const s = state({ games: { [first.picks.game!]: [{ at: T, mode: 'practice', score: 80, ok: 8, n: 10, seconds: 100 }] } });
    expect(kinds(planOf(s, lib, DAY, first.picks))).toEqual(['type', 'abc', 'game ok']);
    const next = planOf(s, lib, addDays(DAY, 1), first.picks);
    expect(next.picks.game).toBe(GAMES[1].id);
    expect(next.picks.day).toBe(addDays(DAY, 1));
  });

  it('counts due reviews, skips questions without a pack, and keeps the row when they are done', () => {
    const due = { last: 0 as const, ok: 0, box: 0, due: DAY, at: T - 2 * 86_400_000 };
    const s = state({ q: { 'tt-a-01': ans(due), 'tt-a-02': ans(due), 'gone-1': ans(due) } });
    const p = planOf(s, lib, DAY);
    expect(p.tasks[0]).toEqual({ kind: 'review', done: false, left: 2 });
    const after = planOf(state(), lib, DAY, p.picks);
    expect(after.tasks.at(-1)).toEqual({ kind: 'review', done: true, left: 0 });
  });

  it('replaces a type whose pack went away, and lives without any question', () => {
    const p = planOf(state(), lib, DAY, { day: DAY, review: 0, type: { id: 'old', why: 'weak' }, game: 'gone' });
    expect(lib.byType.has(p.picks.type!.id)).toBe(true);
    expect(p.picks.game).toBe(GAMES[0].id);
    expect(kinds(planOf(state(), fakeLib([]), DAY))).toEqual(['game', 'abc']);
  });

  it('suggests a type too small for a set only when there is no other', () => {
    const l = fakeLib([...many(2), ...many(6, { type: 'data' }, 'tt-b')]);
    for (let i = 0; i < 4; i++) expect(planOf(state(), l, addDays(DAY, i)).picks.type?.id).toBe('data');
  });

  it('says that a type has rested only when it has', () => {
    const l = fakeLib(many(6));
    const why = (days: number) => planOf(state({ q: { 'tt-a-01': ans({ at: T - days * 86_400_000 }) } }), l, DAY).picks.type?.why;
    expect([why(1), why(6), why(7)]).toEqual(['left', 'left', 'rest']);
    // the small sample can be solved to the end
    const all = Object.fromEntries(l.byType.get('calc')!.map((id) => [id, ans({ at: T - 86_400_000 })]));
    expect(planOf(state({ q: all }), l, DAY).picks.type?.why).toBe('again');
  });
  it('asks for no more questions than a small type has', () => {
    const small = fakeLib(many(3));
    const s = state({ q: Object.fromEntries(many(3).map((q) => [q.id, ans()])) });
    expect(task(planOf(s, small, DAY), 'type')).toMatchObject({ count: 3, done: true });
  });
});

describe('greeting', () => {
  it('follows the hour', () => {
    expect([4, 11, 12, 16, 17, 21, 22, 0, 3].map(greeting)).toEqual([
      '좋은 아침이에요', '좋은 아침이에요', '좋은 오후예요', '좋은 오후예요', '좋은 저녁이에요', '좋은 저녁이에요', '늦은 밤이네요', '늦은 밤이네요', '늦은 밤이네요',
    ]);
  });
});

describe('install', () => {
  const safari = (v: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${v} Mobile/15E148 Safari/604.1`;
  it('knows the browser and where 공유 is', () => {
    expect(iosBrowser(safari('26.1'))).toBe('safari');
    expect(iosBrowser(safari('26.1').replace('Version/26.1', 'CriOS/140.0'))).toBe('other');
    expect(iosBrowser(`${safari('26.1')} KAKAOTALK 25.1`)).toBe('inapp');
    // a web view that does not give its name
    expect(iosBrowser(safari('26.1').replace(' Version/26.1', '').replace(' Safari/604.1', ''))).toBe('inapp');
    expect(shareIsOnTop(safari('26.1'))).toBe(false);
    expect(shareIsOnTop('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15')).toBe(true);
    expect(shareIsHidden(safari('26.1'))).toBe(true);
    expect(shareIsHidden(safari('18.6'))).toBe(false);
    expect(shareInPageMenu(safari('27.2'))).toBe(true);
    expect(shareInPageMenu(safari('26.1'))).toBe(false);
  });
});
