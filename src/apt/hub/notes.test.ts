import { describe, expect, it } from 'vitest';
import type { QState } from '../../types/state';
import { fakeLib, many } from '../../test/fixtures';
import { byDay, bySection, entriesOf, filtersOf, inFilter, memoSet, typesIn } from './notes';
import { toggled } from './StartBar';

const T = '2026-03-10';
const lib = fakeLib([...many(3), ...many(2, { type: 'read' }, 'tt-r')]);
const wrong = (due: string, at = 1): QState => ({ n: 1, ok: 0, last: 0, at, sec: 9, pick: 1, box: 0, due });
const q = { 'tt-a-01': wrong('2026-03-12'), 'tt-a-02': wrong('2026-03-09', 5), 'tt-r-01': wrong(T), 'gone-1': wrong(T), 'tt-a-03': { ...wrong(T), last: 1 as const, box: undefined, due: undefined } };
const rec = { q, marks: { 'tt-a-01': 10, 'tt-r-02': 20 }, notes: { 'tt-a-03': '메모', 'tt-a-02': '메모', 'gone-2': '메모' } };
const ids = (l: { id: string }[]) => l.map((x) => x.id);

describe('오답 노트', () => {
  it('sorts 오답 by the day they come back and counts questions without a pack', () => {
    const e = entriesOf('wrong', lib, rec);
    expect(ids(e.list)).toEqual(['tt-a-02', 'tt-r-01', 'tt-a-01']);
    expect(e.missing).toBe(1);
  });
  it('sorts bookmarks by time and notes by the last answer', () => {
    expect(ids(entriesOf('marked', lib, rec).list)).toEqual(['tt-r-02', 'tt-a-01']);
    expect(ids(entriesOf('memo', lib, rec).list)).toEqual(['tt-a-02', 'tt-a-03']);
    expect(entriesOf('memo', lib, rec).missing).toBe(1);
  });
  it('draws the notes that waited longest', () => {
    expect(memoSet(entriesOf('memo', lib, rec).list, q, 1)).toEqual(['tt-a-03']);
  });
  it('puts overdue ones under 오늘 and counts whole days while rows are cut', () => {
    const { list } = entriesOf('wrong', lib, rec);
    expect(byDay(list, 1, q, T).map((g) => [g.title, g.n, g.items.length])).toEqual([['오늘', 2, 1]]);
    expect(byDay(list, 9, q, T).map((g) => [g.title, g.n])).toEqual([['오늘', 2], ['2일 뒤', 1]]);
  });
  it('offers only filters that change something', () => {
    const all = [...lib.questions.values()];
    expect(filtersOf(all, lib.areas).map((f) => `${f.label} ${f.n}`)).toEqual(['전체 5', 'GSAT 수리 3', 'SKCT 언어이해 2']);
    expect(filtersOf(all.slice(0, 2), lib.areas)).toEqual([]);
    expect(all.filter((x) => inFilter(x, 'e:SKCT'))).toHaveLength(2);
    expect(typesIn('a:su', lib.areas)).toEqual(['calc', 'data'].filter((t) => lib.byType.has(t)));
    expect(typesIn('all', lib.areas)).toBeUndefined();
  });
});

it('groups printed order by section', () => {
  expect(bySection([...lib.questions.values()], () => '시험용').map((g) => [g.title, g.n])).toEqual([['시험용 · 연습 1회', 5]]);
});

it('treats every choice as no restriction', () => {
  expect(toggled([], 'a', 3)).toEqual(['a']);
  expect(toggled(['a'], 'a', 3)).toEqual([]);
  expect(toggled(['a', 'b'], 'c', 3)).toEqual([]);
});
