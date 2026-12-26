import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { useLibrary } from '../pack/library';
import { packTwins, type Twins } from '../pack/twins';
import { initialState, useStore } from '../state/store';
import { many, useFakeLib } from '../test/fixtures';
import { dayKey } from '../lib/dates';
import { asked, freshNumbers, willChange } from './numbers';
import { answerNow, beginRun, finishRun, replaceLostNumbers, setNumbers, setPick, swapNumbers, unmarkable } from './run';
import { withRun } from './select';

const [a, b, c] = many(3).map((x) => x.id); // the printed answer is 2
const run = () => useStore.getState().run!;
const records = () => useStore.getState().q;
/** versions 11 (answer 4) and 12 (answer 5) */
const forms = packTwins([11, 12].map((key) => ({ key, answer: key - 7, text: { stem: `${key}번째 숫자`, choices: ['1', '2', '3', '4', '5'], sol: [{ k: 'p' as const, t: `${key} 풀이` }] } })));
const twins: Twins = new Map([a, b].map((id) => [id, forms]));
/** versions by their key, each with its right answer; they are asked in this order */
const versions = (right: Record<number, number>) => packTwins(Object.entries(right).map(([key, answer]) => ({ key: Number(key), answer, text: { stem: `${key}번째 숫자`, choices: ['1', '2', '3', '4', '5'], sol: [] } })));
const begin = (qids: string[], more = {}) => beginRun({ title: 't', from: '#/apt', qids, ...more });

beforeEach(() => {
  useFakeLib(many(3));
  useLibrary.setState({ twins });
  useStore.setState({ ...initialState(), hydrated: true });
});

describe('a question that is solved again', () => {
  it('is printed the first time, then has other numbers and their answer each time', () => {
    begin([a, c]);
    expect(run().twins).toBeUndefined();
    answerNow(a, 1);
    answerNow(c, 1);
    begin([a, c]);
    expect(run().twins).toEqual({ [a]: 11 }); // c has no other numbers
    expect(asked(run(), a, useLibrary.getState())).toMatchObject({ stem: '11번째 숫자', answer: 4 });
    expect(answerNow(a, 2)).toBe(false); // the remembered answer of the book does not help
    expect(records()[a]).toMatchObject({ n: 2, last: 0, pick: 2, twin: 11 });
    begin([a]);
    expect(run().twins).toEqual({ [a]: 12 });
    expect(answerNow(a, 5)).toBe(true);
    expect(records()[a]).toMatchObject({ last: 1, twin: 12, box: 0 });
    begin([a]);
    expect(run().twins).toEqual({ [a]: 11 });
  });
  it('stays as printed in a mock test and for whoever wants the book', () => {
    begin([a]);
    answerNow(a, 1);
    begin([a], { examId: 'tt-1' });
    expect(run().twins).toBeUndefined();
    begin([a], { prefs: { numbers: 'book' } });
    expect(run().twins).toBeUndefined();
    expect(answerNow(a, 2)).toBe(true);
    expect(records()[a].twin).toBeUndefined();
    expect(willChange(a, { numbers: 'new' }, useLibrary.getState())).toBe(true);
    expect(willChange(a, { numbers: 'book' }, useLibrary.getState())).toBe(false);
    expect(willChange(c, { numbers: 'new' }, useLibrary.getState())).toBe(false);
  });
  it('goes on with the next version after an answer as printed, not with the first again', () => {
    begin([a]);
    answerNow(a, 1);
    begin([a]);
    answerNow(a, 1); // 11
    for (const pick of [1, 2]) {
      begin([a], { prefs: { numbers: 'book' } });
      answerNow(a, pick);
      expect(records()[a]).toMatchObject({ pick, past: 11 });
      expect(records()[a].twin).toBeUndefined();
    }
    begin([a]);
    expect(run().twins).toEqual({ [a]: 12 });
    answerNow(a, 1);
    expect(records()[a].past).toBeUndefined();
  });
  it('knows the answers of the set that a new one replaces', () => {
    begin([a], { prefs: { feedback: 'end' } });
    setPick(a, 1);
    begin([a]);
    expect(run().twins).toEqual({ [a]: 11 });
  });
  it('does not get the answer that was right the last time, when there is another version', () => {
    // 21 and 22 are asked one after the other; 22 has the answer of the book, which was right the last time
    useLibrary.setState({ twins: new Map([[a, versions({ 21: 4, 22: 2, 23: 5 })]]) });
    const lib = useLibrary.getState();
    expect(freshNumbers([a], { [a]: { twin: 21 } } as never, lib)).toEqual({ [a]: 22 });
    expect(freshNumbers([a], { [a]: { past: 21 } } as never, lib)).toEqual({ [a]: 23 });
    useLibrary.setState({ twins: new Map([[a, versions({ 22: 2 })]]) });
    expect(freshNumbers([a], { [a]: { twin: 22 } } as never, useLibrary.getState())).toEqual({ [a]: 22 });
  });
});

describe('questions on one table', () => {
  const [g, h, i] = ['tt-g-01', 'tt-g-02', 'tt-g-03'];
  const six = () => versions({ 31: 1, 32: 3, 33: 4, 34: 5, 35: 1, 36: 3 });
  const fresh = (qids: string[], q: object) => freshNumbers(qids, q as never, useLibrary.getState());
  beforeEach(() => {
    useFakeLib([...many(3), ...many(3, { group: 'g1' }, 'tt-g')]);
    useLibrary.setState({ twins: new Map([[a, forms], ...[g, h, i].map((id) => [id, six()] as const)]) });
  });

  it('get the same version, in whatever order they stand', () => {
    expect(fresh([g, h, a], { [g]: { twin: 32 }, [h]: { twin: 32 }, [a]: { twin: 11 } })).toEqual({ [g]: 33, [h]: 33, [a]: 12 });
    // one was asked more often: both go on from there, neither meets again what it has just had
    const q = { [g]: { twin: 32 }, [h]: { twin: 34 } };
    expect(fresh([g, h], q)).toEqual({ [g]: 35, [h]: 35 });
    expect(fresh([h, g], q)).toEqual({ [g]: 35, [h]: 35 });
    expect(fresh([g, h], { [g]: { twin: 36 }, [h]: { twin: 32 } })).toEqual({ [g]: 33, [h]: 33 });
    // 32 has the answer that was right for the first one last time
    expect(fresh([g, h], { [g]: { twin: 36 }, [h]: { twin: 31 } })).toEqual({ [g]: 33, [h]: 33 });
  });
  it('take the one along that was not met before', () => {
    expect(fresh([g, h], { [h]: { twin: 32 } })).toEqual({ [g]: 33, [h]: 33 });
    expect(fresh([g, h], { [h]: {} })).toEqual({ [g]: 31, [h]: 31 });
    expect(fresh([g, h], {})).toEqual({});
  });
  it('do not get a version that one of them does not have', () => {
    useLibrary.setState({ twins: new Map([[g, six()], [h, forms]]) });
    expect(fresh([g, h, i], { [g]: { twin: 32 }, [h]: { twin: 11 }, [i]: {} })).toEqual({ [g]: 33, [h]: 12 });
  });
  it('change together, those without an answer', () => {
    begin([g, h, i]);
    for (const id of [g, h, i]) answerNow(id, 1);
    begin([g, h, i], { prefs: { feedback: 'end' } });
    expect(run().twins).toEqual({ [g]: 31, [h]: 31, [i]: 31 });
    setPick(h, 4);
    swapNumbers(g);
    expect(run().twins).toEqual({ [h]: 31 });
    expect(run().answers[h].pick).toBe(4);
    swapNumbers(i); // back to what the answered one shows
    expect(run().twins).toEqual({ [g]: 31, [h]: 31, [i]: 31 });
    setPick(h, null);
    swapNumbers(h);
    expect(run().twins).toEqual({});
    setPick(g, 1);
    swapNumbers(h); // the answered one shows the book: these two still belong together
    expect(run().twins).toEqual({ [h]: 31, [i]: 31 });
  });
  it('stay together when a new file replaces their version', () => {
    begin([g, h, i]);
    for (const id of [g, h, i]) answerNow(id, 1);
    begin([g, h]); // these two go on
    answerNow(g, 1);
    answerNow(h, 1);
    begin([g, h, i], { prefs: { feedback: 'end' } });
    expect(run().twins).toEqual({ [g]: 32, [h]: 32, [i]: 32 });
    const next = versions({ 31: 1, 33: 4, 34: 5, 35: 1, 36: 3 });
    const old = six().map((f) => ({ ...f, rows: f.rows.filter((r) => r[0] === 32), old: true as const }));
    setPick(i, 2);
    useLibrary.setState({ twins: new Map([g, h, i].map((id) => [id, [...next, ...old]])) });
    replaceLostNumbers();
    expect(run().twins).toEqual({ [g]: 33, [h]: 33, [i]: 32 });
  });
});

describe('going back to the numbers of the book', () => {
  it('takes back what was chosen, and is marked by the answer of the book', () => {
    begin([a], { prefs: { feedback: 'end' } });
    setPick(a, 1);
    finishRun();
    begin([a], { prefs: { feedback: 'end' } });
    setPick(a, 4);
    setNumbers(a, 0);
    expect(run().twins).toEqual({});
    expect(run().answers[a].pick).toBeNull();
    setPick(a, 2);
    finishRun();
    expect(records()[a]).toMatchObject({ last: 1, pick: 2 });
    setNumbers(a, 11); // too late
    expect(run().twins).toEqual({});
  });
});

describe('answers and their numbers', () => {
  it('are read together where a set is not handed in yet', () => {
    begin([a]);
    answerNow(a, 1);
    begin([a], { prefs: { feedback: 'end' } });
    setPick(a, 4);
    const q = withRun(records(), run(), useLibrary.getState(), dayKey());
    expect(q[a]).toMatchObject({ n: 2, last: 1, twin: 11 });
  });
  it('are never marked by other numbers, when the file on the phone has changed', () => {
    begin([a, b]);
    answerNow(a, 1);
    answerNow(b, 1);
    begin([a, b], { prefs: { feedback: 'end' } });
    setPick(a, 4);
    const [form] = forms;
    useLibrary.setState({ twins: new Map([[a, [{ ...form, rows: form.rows.slice(1) }]]]) });
    expect(asked(run(), a, useLibrary.getState())).toBeUndefined();
    replaceLostNumbers(); // b had no answer yet, a keeps its own
    expect(run().twins).toEqual({ [a]: 11 });
    expect(asked(run(), b, useLibrary.getState())).toMatchObject({ answer: 2 });
    expect(unmarkable(run())).toBe(1);
    finishRun();
    expect(records()[a]).toMatchObject({ n: 1, pick: 1 }); // the record of the first time
    begin([a]);
    expect(run().twins).toEqual({ [a]: 12 });
  });
  it('are marked by the numbers they were given to, which a new file has left here for that', () => {
    begin([a, b]);
    answerNow(a, 1);
    answerNow(b, 1);
    begin([a, b], { prefs: { feedback: 'end' } });
    setPick(a, 4);
    const [form] = forms;
    const gone = [{ ...form, rows: form.rows.slice(1) }, { ...form, rows: form.rows.slice(0, 1), old: true as const }];
    useLibrary.setState({ twins: new Map([[a, gone], [b, gone]]) });
    replaceLostNumbers(); // b had no answer yet: it gets the numbers of the new file
    expect(run().twins).toEqual({ [a]: 11, [b]: 12 });
    expect(unmarkable(run())).toBe(0);
    finishRun();
    expect(records()[a]).toMatchObject({ n: 2, last: 1, twin: 11 });
    begin([a]);
    expect(run().twins).toEqual({ [a]: 12 });
    useLibrary.setState({ twins: new Map([[a, gone.slice(1)]]) }); // nothing to ask any more
    expect(willChange(a, { numbers: 'new' }, useLibrary.getState())).toBe(false);
    begin([a]);
    expect(run().twins).toBeUndefined();
  });
});
