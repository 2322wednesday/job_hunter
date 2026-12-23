import { describe, expect, it } from 'vitest';
import type { QState } from '../types/state';
import { fakeLib, many } from '../test/fixtures';
import { addDays } from '../lib/dates';
import { record } from '../lib/review';
import { accuracy, statOf, suggestTypes, weakness } from './stats';
import { FOODS, nextFood } from '../pet/foods';

const today = '2026-12-23';
const DAY = 86_400_000;
const NOON = Date.UTC(2026, 11, 23, 3); // of today, in Seoul
const st = (last: 0 | 1, at = 1, extra: Partial<QState> = {}): QState => ({ n: 1, ok: last, last, at, sec: 60, pick: 1, ...extra });

describe('statistics per type', () => {
  it('counts answers, reviews and time', () => {
    const q = { a: st(1), b: st(0, 5, { box: 0, due: today, sec: 30 }) };
    const s = statOf(['a', 'b', 'c'], q, today);
    expect(s).toEqual({ total: 3, seen: 2, ok: 1, fixed: 0, again: 0, missed: 1, wrong: 1, due: 1, sec: 45, at: 5, today: 0 });
    expect(accuracy(s)).toBe(0.5);
    expect(accuracy(statOf(['c'], q, today))).toBeNull();
    expect(weakness(statOf(['c'], q, today))).toBe(0.5);
  });
  it('accuracy is about the first answer: reviews do not push it towards 100 %', () => {
    const play = (...oks: boolean[]) => oks.reduce<QState | undefined>((r, ok, i) => record(r, { ok, pick: 1, sec: 60, at: i }, addDays(today, 20 * i - 100)), undefined)!;
    const q = { a: play(true), b: play(false, true, true, true, true), c: play(false), d: play(true, false) };
    const s = statOf(Object.keys(q), q, today);
    expect(s).toMatchObject({ seen: 4, ok: 2, fixed: 1 });
    expect(accuracy(s)).toBe(0.5);
    // a record without a note of the first answer
    expect(statOf(['a', 'b'], { a: st(1, 1, { n: 3, ok: 2 }), b: st(1, 1, { n: 2, ok: 2 }) }, today)).toMatchObject({ ok: 1, fixed: 1 });
  });
  it('nor do they make the type look fast', () => {
    const slow = record(undefined, { ok: false, pick: 1, sec: 110, at: 1 }, today);
    const again = record(slow, { ok: true, pick: 2, sec: 8, at: 2 }, today);
    const dunno = record(record(undefined, { ok: false, pick: 0, sec: 2, at: 1 }, today), { ok: true, pick: 2, sec: 9, at: 2 }, today);
    expect(again).toMatchObject({ sec: 8, firstSec: 110 });
    expect(statOf(['a', 'b'], { a: again, b: dunno }, today)).toMatchObject({ sec: 110, again: 2 });
  });
  it('a quick 모르겠어요 does not make a type look fast', () => {
    const dunno = st(0, 5, { box: 0, due: today, sec: 2, pick: 0 });
    expect(statOf(['a', 'b'], { a: st(1), b: dunno }, today).sec).toBe(60);
    expect(statOf(['a', 'b'], { b: dunno }, today).sec).toBe(2);
  });
  it('suggests the weakest, a new and a rested type, each once', () => {
    const lib = fakeLib([...many(7), ...many(6, { type: 'data' }, 'tt-d'), ...many(2, { type: 'read' }, 'tt-r')]);
    const q = Object.fromEntries([...many(6).map((x) => [x.id, st(1, 10)]), ...many(6, {}, 'tt-d').map((x) => [x.id, st(0, 20, { box: 0, due: today })])]);
    expect(suggestTypes(lib, q, today).map((x) => [x.why, x.type.id])).toEqual([['weak', 'data'], ['new', 'read'], ['rest', 'calc']]);
    expect(suggestTypes(lib, q, today, ['SKCT']).map((x) => x.type.id)).toEqual(['read']);
    expect(suggestTypes(lib, {}, today)).toHaveLength(1);
  });
  it('still knows a weak type when 오답 복습 has put its mistakes right', () => {
    const again = st(1, NOON - DAY, { n: 2, ok: 1, box: 1, due: '2026-12-25' });
    const lib = fakeLib([...many(12), ...many(12, { type: 'data' }, 'tt-d')]);
    const q = Object.fromEntries([...many(10).map((x) => [x.id, again]), ...many(10, {}, 'tt-d').map((x) => [x.id, st(1, NOON - DAY)])]);
    expect(suggestTypes(lib, q, today)[0]).toMatchObject({ why: 'weak', type: { id: 'calc' } });
  });
  it('one set of the weakest type a day, then something else', () => {
    const lib = fakeLib([...many(12), ...many(6, { type: 'data' }, 'tt-d')]);
    const q = Object.fromEntries(many(5).map((x) => [x.id, st(0, NOON, { box: 0, due: '2026-12-24' })]));
    expect(suggestTypes(lib, q, today)[0]).toMatchObject({ why: 'new', type: { id: 'data' } });
    expect(suggestTypes(lib, q, '2026-12-24')[0]).toMatchObject({ why: 'weak', type: { id: 'calc' } });
  });
  it('calls a type rested only after a week, the one with more open questions first', () => {
    const lib = fakeLib([...many(7), ...many(40, { type: 'data' }, 'tt-d'), ...many(6, { type: 'read' }, 'tt-r')]);
    const at = (days: number, data: number) => Object.fromEntries([...many(6).map((x) => [x.id, st(1, NOON - days * DAY)]), ...many(6, {}, 'tt-d').map((x) => [x.id, st(1, NOON - data * DAY)])]);
    expect(suggestTypes(lib, at(1, 2), today).map((x) => x.why)).toEqual(['new']);
    expect(suggestTypes(lib, at(9, 8), today).map((x) => [x.why, x.type.id])).toEqual([['new', 'read'], ['rest', 'data']]);
    // nothing else to offer
    expect(suggestTypes(lib, at(1, 2), today, ['GSAT']).map((x) => [x.why, x.type.id])).toEqual([['rest', 'data']]);
  });
  it('goes on with open questions before old ones are solved again', () => {
    const lib = fakeLib([...many(5), ...many(9, { type: 'data' }, 'tt-d')]);
    const q = Object.fromEntries([...many(5).map((x) => [x.id, st(1, NOON - 30 * DAY)]), ...many(5, {}, 'tt-d').map((x) => [x.id, st(1, NOON - DAY)])]);
    expect(suggestTypes(lib, q, today).map((x) => x.type.id)).toEqual(['data']);
  });
  it('new types from each area in turn', () => {
    const lib = fakeLib([...many(5), ...many(5, { type: 'data' }, 'tt-d'), ...many(5, { type: 'read' }, 'tt-r')]);
    const q = Object.fromEntries(many(5).map((x) => [x.id, st(1, NOON - DAY)]));
    expect(suggestTypes(lib, q, today)[0]).toMatchObject({ why: 'new', type: { id: 'read' } });
  });
  it('does not send the learner back into a weak type while all its mistakes wait for their day', () => {
    const lib = fakeLib([...many(5), ...many(5, { type: 'read' }, 'tt-r')]);
    const q = Object.fromEntries([...many(5).map((x) => [x.id, st(0, 20, { box: 0, due: '2026-12-24' })]), ...many(5, {}, 'tt-r').map((x) => [x.id, st(1, 10)])]);
    expect(suggestTypes(lib, q, today)[0]).toMatchObject({ why: 'rest', type: { id: 'read' } });
    expect(suggestTypes(lib, q, '2026-12-24')[0]).toMatchObject({ why: 'weak', type: { id: 'calc' } });
  });
});

it('snacks change from session to session', () => {
  const tray: string[] = [];
  for (let i = 0; i < FOODS.length; i++) tray.push(nextFood(tray, 20445));
  expect(new Set(tray).size).toBe(FOODS.length);
  expect(nextFood([], 20446)).not.toBe(nextFood([], 20445));
});
