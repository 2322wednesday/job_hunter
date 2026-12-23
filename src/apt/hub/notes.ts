// 오답 노트: which questions are in it, in which order, and the filters over them (pure).
import type { DayKey, PersistedState } from '../../types/state';
import type { Library, LibQuestion } from '../../pack/library';
import { inReview } from '../../lib/review';
import { backWords } from './words';

export type Tab = 'wrong' | 'marked' | 'memo';
type Records = Pick<PersistedState, 'q' | 'marks' | 'notes'>;

export interface Entries {
  list: LibQuestion[];
  /** records whose question is not on this phone (pack removed, or a backup without its packs) */
  missing: number;
}

/** 오답: what comes back first is first. 북마크: newest first. 메모: last answered first. */
export function entriesOf(tab: Tab, lib: Pick<Library, 'questions'>, { q, marks, notes }: Records): Entries {
  const ids = tab === 'wrong' ? Object.keys(q).filter((id) => inReview(q[id])) : Object.keys(tab === 'marked' ? marks : notes);
  const list = ids.flatMap((id) => lib.questions.get(id) ?? []);
  const due = (x: LibQuestion) => q[x.id].due ?? '';
  const at = (x: LibQuestion) => (tab === 'marked' ? marks[x.id] : (q[x.id]?.at ?? 0));
  if (tab === 'wrong') list.sort((a, b) => due(a).localeCompare(due(b)) || at(a) - at(b));
  else list.sort((a, b) => at(b) - at(a) || a.id.localeCompare(b.id));
  return { list, missing: ids.length - list.length };
}

/** A set of questions with a note: the ones not solved for the longest time, so that every note has its turn. */
export const memoSet = (list: readonly LibQuestion[], q: Records['q'], count: number): string[] =>
  list
    .map((x) => x.id)
    .sort((a, b) => (q[a]?.at ?? 0) - (q[b]?.at ?? 0))
    .slice(0, count);

/** 'all', 'e:<exam>' or 'a:<area id>' */
export type Filter = string;

export const inFilter = (x: LibQuestion, f: Filter): boolean => f === 'all' || f === `e:${x.area.exam}` || f === `a:${x.area.id}`;

/** Only what the list really holds; empty = there is nothing to choose between. */
export function filtersOf(list: readonly LibQuestion[], areas: Library['areas']): { value: Filter; label: string; n: number }[] {
  const n = new Map<string, number>();
  for (const x of list) for (const k of [`e:${x.area.exam}`, `a:${x.area.id}`]) n.set(k, (n.get(k) ?? 0) + 1);
  const have = areas.filter((a) => n.has(`a:${a.id}`));
  if (have.length < 2) return [];
  const exams = [...new Set(have.map((a) => a.exam))];
  const out = [{ value: 'all', label: '전체', n: list.length }];
  for (const e of exams) {
    const own = have.filter((a) => a.exam === e);
    if (exams.length > 1) out.push({ value: `e:${e}`, label: own.length > 1 ? `${e} 전체` : `${e} ${own[0].name}`, n: n.get(`e:${e}`)! });
    if (own.length > 1) for (const a of own) out.push({ value: `a:${a.id}`, label: exams.length > 1 ? `${e} ${a.name}` : a.name, n: n.get(`a:${a.id}`)! });
  }
  return out;
}

/** The types behind a filter, for a SetSpec; undefined = all. */
export const typesIn = (f: Filter, areas: Library['areas']): string[] | undefined =>
  f === 'all' ? undefined : areas.filter((a) => f === `e:${a.exam}` || f === `a:${a.id}`).flatMap((a) => a.types.map((t) => t.id));

export interface Group {
  title: string;
  n: number;
  items: LibQuestion[];
}

/** The first `shown` 오답 under the day they come back; `n` counts the whole day. */
export function byDay(list: readonly LibQuestion[], shown: number, q: PersistedState['q'], today: DayKey): Group[] {
  const out: Group[] = [];
  list.forEach((x, i) => {
    const title = backWords(q[x.id].due ?? today, today);
    let g = out.at(-1);
    if (g?.title !== title) {
      if (i >= shown) return;
      g = { title, n: 0, items: [] };
      out.push(g);
    }
    g!.n++;
    if (i < shown) g!.items.push(x);
  });
  return out;
}

/** Printed order: neighbours of the same section of the same book share one heading. */
export function bySection(list: readonly LibQuestion[], packName: (id: string) => string): Group[] {
  const out: Group[] = [];
  for (const x of list) {
    const title = [...new Set([packName(x.pack), x.src.section])].join(' · ');
    const g = out.at(-1);
    if (g?.title === title) {
      g.items.push(x);
      g.n++;
    } else out.push({ title, n: 1, items: [x] });
  }
  return out;
}
