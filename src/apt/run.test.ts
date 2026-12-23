import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { initialState, useStore } from '../state/store';
import { many, useFakeLib } from '../test/fixtures';
import { dayKey } from '../lib/dates';
import { XP } from '../lib/gamify';
import { addTime, answeredCount, answerNow, beginRun, finishRun, rightCount, setPick, unmarkable } from './run';

const ids = many(6).map((x) => x.id);
const run = () => useStore.getState().run!;
const day = () => useStore.getState().stats.days[dayKey()];

beforeEach(() => {
  useFakeLib([...many(6), ...many(2, { type: 'read' }, 'tt-r')]);
  useStore.setState({ ...initialState(), hydrated: true });
});

describe('a set with solutions after every question', () => {
  it('books each answer once, with XP, time and the review schedule', () => {
    beginRun({ title: '응용계산', from: '#/apt/calc', qids: ids });
    expect(run().limit).toBe(6 * 90);
    addTime(ids[0], 40);
    expect(answerNow(ids[0], 2)).toBe(true);
    expect(answerNow(ids[0], 3)).toBe(true); // a double tap changes nothing
    addTime(ids[1], 20);
    expect(answerNow(ids[1], 5)).toBe(false);
    expect(useStore.getState().q[ids[0]]).toMatchObject({ n: 1, ok: 1, sec: 40, pick: 2 });
    expect(useStore.getState().q[ids[1]]).toMatchObject({ last: 0, box: 0 });
    expect(run().xp).toBe(XP.aptOk + XP.aptTry);
    expect(day().n.apt).toBe(2);
    expect(day().seconds.apt).toBe(60);
    expect(run().used).toBe(60);
  });
  it('gives the bonus for five, one snack, and finishes only once', () => {
    beginRun({ title: 't', from: '#/apt', qids: ids });
    for (const id of ids.slice(0, 5)) answerNow(id, 2);
    finishRun();
    const xp = run().xp;
    expect(xp).toBe(5 * XP.aptOk + XP.aptSet);
    finishRun();
    expect(run().xp).toBe(xp);
    expect(useStore.getState().stats.totalXp).toBe(xp);
    expect(day().foods).toHaveLength(1);
    expect(day().sessions).toBe(1);
    expect(run().events.map((e) => e.type)).toEqual(['started']);
    expect(run().done).toBe(true);
  });
  it('pays little for the same right answer again on the same day', () => {
    beginRun({ title: 't', from: '#/apt', qids: ids });
    answerNow(ids[0], 2);
    beginRun({ title: 't', from: '#/apt', qids: ids });
    answerNow(ids[0], 2);
    expect(run().xp).toBe(1);
  });
});

describe('a set like the test', () => {
  const exam = () => beginRun({ title: '1회', from: '#/apt', qids: ids, prefs: { feedback: 'end', timer: 'exam' }, examId: 'tt-1', limit: 600 });
  it('records nothing before it is handed in; answers can change', () => {
    exam();
    setPick(ids[0], 1);
    setPick(ids[0], 2);
    setPick(ids[1], 4);
    setPick(ids[2], 3);
    setPick(ids[2], null);
    expect(answeredCount(run())).toBe(2);
    expect(useStore.getState().q).toEqual({});
    addTime(ids[0], 30);
    finishRun();
    expect(rightCount(run())).toBe(1);
    expect(Object.keys(useStore.getState().q)).toEqual([ids[0], ids[1]]);
    expect(useStore.getState().exams['tt-1']).toMatchObject([{ ok: 1, answered: 2, n: 6, sec: 30 }]);
    setPick(ids[0], 5); // marked answers stay
    expect(run().answers[ids[0]].pick).toBe(2);
  });
  it('an unfinished set is recorded when another one replaces it', () => {
    exam();
    setPick(ids[0], 2);
    beginRun({ title: 'next', from: '#/apt', qids: ids });
    expect(useStore.getState().q[ids[0]]).toMatchObject({ last: 1 });
    expect(run().title).toBe('next');
    expect(run().xp).toBe(0);
    // a mock test keeps its result, like after 여기까지 채점
    expect(useStore.getState().exams['tt-1']).toMatchObject([{ ok: 1, answered: 1, n: 6 }]);
    beginRun({ title: 'third', from: '#/apt', qids: ids });
    expect(day().sessions).toBe(1); // nothing was answered in 'next'
  });
  it('makes no result out of answers whose pack is gone', () => {
    exam();
    setPick(ids[0], 2);
    setPick(ids[1], 2);
    expect(unmarkable(run())).toBe(0);
    useFakeLib([{ id: 'other-1' }]);
    expect(unmarkable(run())).toBe(2);
    finishRun();
    expect(useStore.getState().exams).toEqual({});
    expect(useStore.getState().stats.totalXp).toBe(0);
    expect(run().food).toBeUndefined();
  });
  it('survives questions whose pack is gone', () => {
    beginRun({ title: 't', from: '#/apt', qids: ['gone-1', ids[0]] });
    expect(answerNow('gone-1', 2)).toBe(false);
    answerNow(ids[0], 2);
    finishRun();
    expect(rightCount(run())).toBe(1);
  });
});
